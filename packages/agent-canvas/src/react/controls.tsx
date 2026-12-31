/**
 * The controls, each a native form element on a value of the reply.
 *
 * One outside a form is a tool the reader plays with, so it always works, in an old reply too. One
 * inside a form, and a choice that asks, is an answer: it works while the reply can be answered.
 */
import { createContext, useContext, useId, useState } from "react";
import type { ReactElement, ReactNode } from "react";
import { splitUnit } from "../figure.js";
import { formAnswer, formatFigure } from "../index.js";
import type { ChoiceNode, FormNode, InputNode, Option, SliderNode } from "../types.js";
import { useHost } from "./host.js";
import { ChevronIcon } from "./icons.js";
import { Sheet } from "./sheet.js";

const InForm = createContext(false);

/** Whether an answer can be given no more. */
function useClosed(): boolean {
  const { say } = useHost();
  return useContext(InForm) && say === undefined;
}

export function Slider({ node }: { node: SliderNode }): ReactElement {
  const { lang, change } = useHost();
  const id = useId();
  const { name, label, min, max, step, value } = node;
  const shown = formatFigure(value, node, lang);
  // The model may name a value between two steps. The browser would show the nearest step instead, so
  // the steps begin with the first move.
  const place = (value - min) / step;
  const between = Math.abs(place - Math.round(place)) > 1e-6;
  const filled = max > min ? ((value - min) / (max - min)) * 100 : 0;
  return (
    <div className="ac-field">
      <div className="ac-field-head">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id}>{shown}</output>
      </div>
      <input
        id={id}
        type="range"
        className="ac-slider"
        style={{ "--_filled": `${filled}%` } as React.CSSProperties}
        min={min}
        max={max}
        step={between ? "any" : step}
        value={value}
        aria-valuetext={shown}
        disabled={useClosed()}
        onChange={(event) => {
          const steps = Math.round((Number(event.target.value) - min) / step);
          change(name, Math.min(max, Number((min + steps * step).toPrecision(12))));
        }}
      />
    </div>
  );
}

export function Input({ node }: { node: InputNode }): ReactElement {
  const { change } = useHost();
  const id = useId();
  const { name, label, kind, value, placeholder } = node;
  const [before, after] = splitUnit(node.unit);
  // What is being typed stays as typed ("1.", an unfinished syllable) while the value follows.
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <div className="ac-field">
      {label !== undefined && <label htmlFor={id}>{label}</label>}
      <div className="ac-box">
        {before !== "" && <span className="ac-quiet">{before}</span>}
        <input
          id={id}
          type={kind}
          {...(kind === "number" ? { step: "any" } : {})}
          placeholder={placeholder}
          value={typed ?? String(value ?? "")}
          disabled={useClosed()}
          onChange={(event) => {
            const text = event.target.value;
            setTyped(text);
            const number = event.target.valueAsNumber;
            change(name, kind !== "number" ? text : Number.isFinite(number) ? number : null);
          }}
          onBlur={() => setTyped(null)}
        />
        {after !== "" && <span className="ac-quiet">{after}</span>}
      </div>
    </div>
  );
}

/** About how wide a text is, in narrow characters: a CJK one takes two. */
export const widthOf = (text: string) =>
  [...text].reduce((sum, char) => sum + (char.codePointAt(0)! > 0x2e7f ? 2 : 1), 0);

/**
 * The shape of a choice follows from its options: a bar for a few short ones, a menu for many. A
 * form has no bars, so that its questions look alike.
 */
export function shapeOf(node: ChoiceNode, inForm: boolean): "bar" | "list" | "menu" {
  const { options, multiple, ask } = node;
  const plain = options.every((option) => option.description === undefined);
  const width = options.reduce((sum, option) => sum + widthOf(option.label), 0);
  if (multiple || !plain) return "list";
  if (!ask && options.length > 7) return "menu";
  return !ask && !inForm && options.length <= 4 && width <= 32 ? "bar" : "list";
}

/** How many options stand side by side when there is room. */
function columnsOf(options: readonly Option[]): 1 | 2 | 3 {
  if (options.some((option) => option.description !== undefined)) return 1;
  const longest = Math.max(...options.map((option) => widthOf(option.label)));
  return longest <= 20 ? 3 : longest <= 32 ? 2 : 1;
}

export function Choice({ node }: { node: ChoiceNode }): ReactElement {
  const { change, say, words } = useHost();
  const id = useId();
  const closedForm = useClosed();
  const { name, label, options, multiple, ask, value } = node;
  const disabled = closedForm || (ask && say === undefined);
  const shape = shapeOf(node, useContext(InForm));
  const picked = Array.isArray(value) ? value : value === null ? [] : [value];

  if (shape === "menu") {
    const at = options.findIndex((option) => picked.includes(option.value));
    return (
      <div className="ac-field">
        {label !== undefined && <label htmlFor={id}>{label}</label>}
        <div className="ac-box">
          <select
            id={id}
            value={at < 0 ? "" : at}
            disabled={disabled}
            aria-label={label === undefined ? words.choose : undefined}
            onChange={(event) => change(name, options[Number(event.target.value)]!.value)}
          >
            {at < 0 && (
              <option value="" disabled>
                {words.choose}
              </option>
            )}
            {options.map((option, i) => (
              <option key={i} value={i}>
                {option.label}
              </option>
            ))}
          </select>
          <ChevronIcon />
        </div>
      </div>
    );
  }

  const pick = (option: Option) => {
    if (!multiple) return change(name, option.value);
    const on = picked.includes(option.value);
    const next = options.filter((each) => (each === option ? !on : picked.includes(each.value)));
    change(
      name,
      next.map((each) => each.value),
    );
  };
  return (
    <fieldset className="ac-field" disabled={disabled}>
      {label !== undefined && <legend>{label}</legend>}
      <div
        className={shape === "bar" ? "ac-segments" : "ac-list"}
        data-columns={columnsOf(options)}
      >
        {options.map((option, i) => {
          const on = picked.includes(option.value);
          const content = (
            <span>
              {option.label}
              {option.description !== undefined && (
                <span className="ac-quiet">{option.description}</span>
              )}
            </span>
          );
          // Picking is answering here, so it takes a button: the arrow keys move between radios
          // and pick each one they pass.
          if (ask && !multiple) {
            return (
              <button
                key={i}
                type="button"
                className="ac-option"
                aria-pressed={on}
                onClick={() => {
                  pick(option);
                  say?.(option.label);
                }}
              >
                {content}
              </button>
            );
          }
          return (
            <label key={i} className="ac-option">
              <input
                type={multiple ? "checkbox" : "radio"}
                name={id}
                checked={on}
                onChange={() => pick(option)}
              />
              {content}
            </label>
          );
        })}
      </div>
      {ask && multiple && (
        <button
          type="button"
          className="ac-send"
          disabled={picked.length === 0}
          onClick={() =>
            say?.(
              options
                .filter((option) => picked.includes(option.value))
                .map((option) => option.label)
                .join(words.joined),
            )
          }
        >
          {words.send}
        </button>
      )}
    </fieldset>
  );
}

export function Form({ node, children }: { node: FormNode; children: ReactNode }): ReactElement {
  const { lang, say, words } = useHost();
  const answer = formAnswer(node, lang);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (answer !== "") say?.(answer);
      }}
    >
      <Sheet
        kind="form"
        title={node.title}
        foot={
          <button type="submit" className="ac-send" disabled={say === undefined || answer === ""}>
            {node.submit ?? words.send}
          </button>
        }
      >
        <InForm.Provider value={true}>{children}</InForm.Provider>
      </Sheet>
    </form>
  );
}
