/** The nodes of a reply as elements. */
import { useContext } from "react";
import type { ReactNode } from "react";
import { formatFigure } from "../index.js";
import type { Node, RowNode, StatNode, StepNode } from "../types.js";
import { Chart } from "./chart.js";
import { Choice, Form, Input, Slider } from "./controls.js";
import { InSheet, useHost } from "./host.js";
import { ArrowIcon, ChevronIcon, ToneIcon } from "./icons.js";
import { CardFigures, figuresIn } from "./past.js";
import { Sheet } from "./sheet.js";

export function Blocks({ nodes }: { nodes: readonly Node[] }): ReactNode {
  return nodes.map((node) => <Block key={node.id} node={node} />);
}

function Block({ node }: { node: Node }): ReactNode {
  const { Markdown, streaming, words } = useHost();
  switch (node.type) {
    case "markdown":
      return <Markdown text={node.text} streaming={streaming && node.open} />;
    case "pending":
      return <Held kind="pending" block={node.block.toLowerCase()} title={node.title} />;
    case "card": {
      const { source, asOf } = node;
      const evidence = [
        ...(source !== undefined ? [`${words.source}: ${source}`] : []),
        ...(asOf !== undefined ? [words.asOf(asOf)] : []),
      ].join(words.joined);
      return (
        <Sheet
          kind="card"
          title={node.title}
          subtitle={node.subtitle}
          foot={evidence === "" ? undefined : <span className="ac-quiet">{evidence}</span>}
        >
          <CardFigures.Provider value={figuresIn(node.children)}>
            <Blocks nodes={node.children} />
          </CardFigures.Provider>
        </Sheet>
      );
    }
    case "row":
      return <Row node={node} />;
    case "stat":
      return (
        <Sheet kind="stat">
          <Stat node={node} />
        </Sheet>
      );
    case "chart":
      return <Chart node={node} />;
    case "steps":
      return (
        <Sheet kind="steps" title={node.title}>
          <ol className="ac-steps">
            {node.children.map((step) => (
              <Step key={step.id} step={step} />
            ))}
          </ol>
        </Sheet>
      );
    case "callout":
      return (
        <InSheet.Provider value={true}>
          <div className="ac-callout" data-tone={node.tone} role="note">
            <ToneIcon tone={node.tone} />
            <div className="ac-stack">
              {node.title !== undefined && <strong>{node.title}</strong>}
              <Blocks nodes={node.children} />
            </div>
          </div>
        </InSheet.Provider>
      );
    case "details":
      return (
        <Sheet kind="details">
          <details className="ac-details">
            <summary>
              <ChevronIcon />
              {node.title}
            </summary>
            <div className="ac-stack">
              <Blocks nodes={node.children} />
            </div>
          </details>
        </Sheet>
      );
    case "slider":
      return (
        <Sheet kind="slider">
          <Slider node={node} />
        </Sheet>
      );
    case "input":
      return (
        <Sheet kind="input">
          <Input node={node} />
        </Sheet>
      );
    case "choice":
      return (
        <Sheet kind="choice">
          <Choice node={node} />
        </Sheet>
      );
    case "form":
      return (
        <Form node={node}>
          <Blocks nodes={node.children} />
        </Form>
      );
    default:
      return null;
  }
}

/** Holds the place of a block that is still arriving, at about the height it will have. */
function Held({
  kind,
  block,
  title,
}: {
  kind: string;
  block: string;
  title?: string | undefined;
}): ReactNode {
  return (
    <Sheet kind={kind} title={title}>
      <div className="ac-held" data-block={block} />
    </Sheet>
  );
}

const SMALL = new Set<Node["type"]>(["stat", "slider", "input", "choice", "pending"]);

/**
 * Cards side by side stay cards; anything else in a row shares one sheet. Figures and controls
 * share the width evenly, so they are shown once all of them are there: with each one more, the
 * others would move.
 */
function Row({ node }: { node: RowNode }): ReactNode {
  const inSheet = useContext(InSheet);
  const { children, open } = node;
  const { streaming } = useHost();
  const arriving = streaming && open;
  const figures = children.every(({ type }) => type === "stat" || type === "pending");
  const small = children.every(({ type }) => SMALL.has(type));
  if (arriving && small) return <Held kind="row" block="stat" />;
  const cells = (
    <div
      className="ac-row"
      data-figures={figures || undefined}
      data-count={children.length}
      data-open={arriving || undefined}
    >
      {children.map((child) => (
        <div key={child.id} className="ac-cell">
          <Block node={child} />
        </div>
      ))}
    </div>
  );
  const sheets = !inSheet && children.some(({ type }) => type === "card");
  return sheets ? cells : <Sheet kind="row">{cells}</Sheet>;
}

function Stat({ node }: { node: StatNode }): ReactNode {
  const { lang, words } = useHost();
  const { label, value, from, better, note } = node;
  const figure = (n: number | string) => (typeof n === "number" ? formatFigure(n, node, lang) : n);
  const change = typeof value === "number" && typeof from === "number" ? value - from : 0;
  const direction = change > 0 ? "up" : "down";
  // The difference of two percentages is in points, not in percent.
  const amount =
    node.format === "percent" || node.format === "ratio"
      ? `${formatFigure(Math.abs(change) * (node.format === "ratio" ? 100 : 1), { format: "number" }, lang)} ${words.points}`
      : figure(Math.abs(change));
  return (
    <div className="ac-stat">
      {label !== "" && <div className="ac-quiet">{label}</div>}
      <div className="ac-figure">{figure(value)}</div>
      {from !== undefined && (
        <div className="ac-change">
          {change !== 0 && (
            <span
              data-change={better === undefined ? "neutral" : better === direction ? "good" : "bad"}
            >
              <ArrowIcon direction={direction} />
              {change > 0 ? "+" : "−"}
              {amount}
            </span>
          )}
          <span className="ac-quiet">{words.from(figure(from))}</span>
        </div>
      )}
      {note !== undefined && <div className="ac-quiet">{note}</div>}
    </div>
  );
}

function Step({ step }: { step: StepNode }): ReactNode {
  return (
    <li data-timed={step.time !== undefined || undefined}>
      <div className="ac-stack">
        {step.time !== undefined && <div className="ac-quiet">{step.time}</div>}
        {step.title !== undefined && <strong>{step.title}</strong>}
        <Blocks nodes={step.children} />
      </div>
    </li>
  );
}
