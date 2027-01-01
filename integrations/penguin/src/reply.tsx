/** A reply of an Agent in the PenguinHarness Web App: AgentCanvas between the app and its Markdown. */
import { createContext, useContext, useMemo } from "react";
import type { ReactElement } from "react";
import { toText } from "@prismshadow/agent-canvas";
import { AgentCanvas } from "@prismshadow/agent-canvas/react";
import type {
  MarkdownProps,
  TerminalEvents,
  TerminalHost,
  TerminalRun,
} from "@prismshadow/agent-canvas/react";
import look from "@prismshadow/agent-canvas/style.css";
import { Md } from "@prismshadow/penguin-ui";
import { keptFor } from "./kept";
import theme from "./theme.css";

/** Text that arrived together: where it starts in the reply, and when it came. */
interface Arrival {
  start: number;
  at: number;
}

/** The app's own terminal for a reply: a command runs there as one of the Agent's would. */
export interface ReplyTerminal {
  place: string;
  note?: string;
  start(
    command: string,
    at: { key: string; columns: number; rows: number },
    on: TerminalEvents,
  ): Promise<TerminalRun>;
  find(key: string, on: TerminalEvents): Promise<TerminalRun | null>;
}

/** What the app hands to whoever draws its replies (its slot `ChatModule.replyRenderers`). */
export interface ReplyBodyProps {
  text: string;
  streaming: boolean;
  arrivals?: readonly Arrival[];
  lang: string;
  /** The same for this reply on every visit; empty for one that has no name. */
  replyKey: string;
  canAnswer: boolean;
  /** Puts text into the message box. */
  fill: (text: string) => void;
  /** Absent in an older app, and where the reader can run nothing. */
  terminal?: ReplyTerminal;
}

const Reply = createContext<{ text: string; arrivals: readonly Arrival[] }>({
  text: "",
  arrivals: [],
});

/** The app's Markdown. New words fade in where they are the reply's own; a block's text is not. */
function Markdown({ text, streaming }: MarkdownProps): ReactElement {
  const reply = useContext(Reply);
  const at = reply.arrivals.length === 0 ? -1 : reply.text.lastIndexOf(text);
  const arrivals =
    at < 0
      ? []
      : reply.arrivals.flatMap((each, i) => {
          const end = reply.arrivals[i + 1]?.start ?? reply.text.length;
          return end > at && each.start < at + text.length
            ? [{ ...each, start: Math.max(0, each.start - at) }]
            : [];
        });
  return (
    <div className="md-body md-body-flush">
      <Md text={text} streaming={streaming} arrivals={arrivals} />
    </div>
  );
}

/** The app names a run by its `key`, AgentCanvas by its block. */
const terminalFor = (terminal: ReplyTerminal): TerminalHost => ({
  place: terminal.place,
  ...(terminal.note === undefined ? {} : { note: terminal.note }),
  start: (command, { block, columns, rows }, on) =>
    terminal.start(command, { key: block, columns, rows }, on),
  find: (block, on) => terminal.find(block, on),
});

const NONE: readonly Arrival[] = [];

function Body(props: ReplyBodyProps): ReactElement {
  const { text, streaming, arrivals = NONE, replyKey, canAnswer, fill, terminal } = props;
  const reply = useMemo(() => ({ text, arrivals }), [text, arrivals]);
  const store = useMemo(() => (replyKey === "" ? {} : { store: keptFor(replyKey) }), [replyKey]);
  const host = useMemo(
    () => (terminal === undefined ? {} : { terminal: terminalFor(terminal) }),
    [terminal],
  );
  return (
    <Reply.Provider value={reply}>
      <style href="agent-canvas" precedence="default">
        {look + theme}
      </style>
      <AgentCanvas
        text={text}
        streaming={streaming}
        active={canAnswer}
        onSay={fill}
        markdown={Markdown}
        {...store}
        {...host}
      />
    </Reply.Provider>
  );
}

export const replies = {
  Body,
  plain: (text: string): string => toText(text),
};
