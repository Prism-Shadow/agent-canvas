/**
 * A command the reader runs himself, where the agent runs its own: to sign in, to give a password or
 * a code. He sees all of it, may change it, and only his click or key runs it. What he types and
 * what is printed stays here until he sends it.
 */
import { useId, useRef, useState } from "react";
import type { KeyboardEvent, ReactElement } from "react";
import { hiddenIn, withoutHidden } from "../hidden.js";
import { code as codeBlock } from "../text.js";
import type { TerminalNode } from "../types.js";
import { useHost } from "./host.js";
import { ToneIcon } from "./icons.js";
import { Sheet } from "./sheet.js";
import { TerminalKeys, withControl } from "./terminal-keys.js";
import { useRun } from "./use-run.js";
import type { Words } from "./words.js";

/** As much of the output as goes to the agent. */
const MAX_OUTPUT = 4000;

/** The command in a sentence. */
const named = (command: string, words: Words): string =>
  /[`\n]/.test(command) ? words.theCommand : `\`${command}\``;

/** Its end, from the start of a line. */
function endOf(text: string): string {
  if (text.length <= MAX_OUTPUT) return text;
  const cut = text.slice(-MAX_OUTPUT);
  return cut.slice(cut.indexOf("\n") + 1);
}

export function Terminal({ node }: { node: TerminalNode }): ReactElement {
  const { words, terminal: host, streaming, say } = useHost();
  const id = useId();
  const ready = !streaming && !node.open;
  const [own, setOwn] = useState<string | null>(null);
  const [output, setOutput] = useState<string | null>(null);
  const [control, setControl] = useState(false);

  const element = useRef<HTMLDivElement>(null);
  const run = useRun(node, ready, element, (data) => {
    if (!control || data.length !== 1) return data;
    setControl(false);
    return withControl(data);
  });

  const { phase, end, link } = run;
  const running = phase === "running";
  const command = (running ? run.command : (own ?? run.command)) ?? node.command;
  const hidden = hiddenIn(command);
  const free = ready && host !== undefined && (phase === "idle" || phase === "ended");
  const canRun = free && command.trim() !== "" && hidden.length === 0;

  const isDone = end?.reason === "exit" && end.code === 0;
  const warns = phase !== "looking" && !running && !isDone;

  const start = () => {
    if (!canRun) return;
    setOutput(null);
    run.start(command);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    start();
  };
  const tell = (printed?: string) => {
    if (end === undefined) return;
    const changed = run.changed === true;
    const report = words.report(named(node.command, words), changed, end.reason, end.code);
    const text = printed?.trimEnd() ?? "";
    say?.(text === "" ? report : `${report}\n\n${words.printed}\n\n${codeBlock(text)}`);
  };

  return (
    <Sheet kind="terminal" title={node.title} subtitle={host?.place}>
      <div className="ac-command" data-text={`${command}\n`}>
        <span aria-hidden="true">$</span>
        <textarea
          aria-label={words.command}
          aria-describedby={hidden.length > 0 ? id : undefined}
          rows={1}
          dir="ltr"
          value={command}
          readOnly={!free}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          enterKeyHint="go"
          onChange={(event) => setOwn(event.target.value)}
          onKeyDown={onKeyDown}
        />
        <CopyButton text={command} disabled={hidden.length > 0} />
      </div>
      {ready && hidden.length > 0 && (
        <div className="ac-problem" id={id}>
          <span>{words.hidden(hidden.join(", "))}</span>{" "}
          <button type="button" className="ac-link" onClick={() => setOwn(withoutHidden(command))}>
            {words.removeHidden}
          </button>
        </div>
      )}
      {warns && host?.note !== undefined && host.note !== "" && (
        <div className="ac-note">
          <ToneIcon tone="warning" />
          <span className="ac-quiet">{host.note}</span>
        </div>
      )}
      {run.problem !== undefined && (
        <div className="ac-problem" role="alert">
          {run.problem}
        </div>
      )}
      <div
        className="ac-terminal"
        hidden={!running && !(phase === "ended" && run.printed === true)}
        data-ended={phase === "ended" || undefined}
      >
        <div className="ac-screen" ref={element} />
        {running && <TerminalKeys press={run.press} control={control} onControl={setControl} />}
      </div>
      {link !== undefined && (
        <div className="ac-opens">
          <span className="ac-quiet">{words.opens}</span>{" "}
          <a href={link} target="_blank" rel="noopener noreferrer">
            {link}
          </a>
        </div>
      )}
      {output !== null && phase === "ended" && (
        <div className="ac-output">
          <label htmlFor={`${id}-output`}>{words.output}</label>
          <textarea
            id={`${id}-output`}
            rows={8}
            spellCheck={false}
            value={output}
            onChange={(event) => setOutput(event.target.value)}
          />
        </div>
      )}
      {host !== undefined && (
        <div className="ac-actions">
          {/* Always there, so that a screen reader hears it change. */}
          <span className="ac-ended" role="status" data-reason={end?.reason} data-code={end?.code}>
            {phase === "ended" && end !== undefined && (
              <>
                {end.code !== null && <ToneIcon tone={end.code === 0 ? "success" : "danger"} />}
                {words.ended(end.reason, end.code)}
              </>
            )}
          </span>
          {running && (
            <button type="button" className="ac-plain" onClick={run.stop}>
              {words.stop}
            </button>
          )}
          {!running && output === null && (
            <button
              type="button"
              className={phase === "ended" ? "ac-plain" : "ac-send"}
              disabled={!canRun}
              onClick={start}
            >
              {phase === "ended" ? words.runAgain : words.run}
            </button>
          )}
          {phase === "ended" && say !== undefined && output === null && (
            <>
              {run.printed === true && (
                <button
                  type="button"
                  className="ac-plain"
                  onClick={() => setOutput(endOf(run.text()))}
                >
                  {words.withOutput}
                </button>
              )}
              <button type="button" className="ac-send" onClick={() => tell()}>
                {words.goOn}
              </button>
            </>
          )}
          {phase === "ended" && output !== null && (
            <>
              <button type="button" className="ac-plain" onClick={() => setOutput(null)}>
                {words.cancel}
              </button>
              <button
                type="button"
                className="ac-send"
                disabled={say === undefined}
                onClick={() => {
                  tell(output);
                  setOutput(null);
                }}
              >
                {words.send}
              </button>
            </>
          )}
        </div>
      )}
    </Sheet>
  );
}

function CopyButton({ text, disabled }: { text: string; disabled: boolean }): ReactElement {
  const { words } = useHost();
  const [copied, setCopied] = useState<string | null>(null);
  const copy = async (button: HTMLElement) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // A page without https has no clipboard; the older way works there.
      const field = button.parentElement?.querySelector("textarea");
      field?.select();
      if (!document.execCommand("copy")) return;
    }
    setCopied(text);
  };
  return (
    <button
      type="button"
      className="ac-plain"
      disabled={disabled || text === ""}
      onClick={(event) => void copy(event.currentTarget)}
    >
      {copied === text ? words.copied : words.copy}
    </button>
  );
}
