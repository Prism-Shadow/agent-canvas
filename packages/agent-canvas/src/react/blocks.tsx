/** The nodes of a reply as elements. */
import { useContext } from "react";
import type { ReactNode } from "react";
import { formatFigure } from "../index.js";
import type { Node, PendingNode, RowNode, StatNode, StepNode } from "../types.js";
import { Chart } from "./chart.js";
import { Choice, Form, Input, Slider } from "./controls.js";
import { InSheet, useHost } from "./host.js";
import { ArrowIcon, ChevronIcon, ToneIcon } from "./icons.js";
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
      return <Pending node={node} />;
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
          <Blocks nodes={node.children} />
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
        <Sheet kind="steps">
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

/** Holds the place of a block whose opening tag is still arriving, at about the height it will have. */
function Pending({ node }: { node: PendingNode }): ReactNode {
  return (
    <Sheet kind="pending">
      <div className="ac-held" data-block={node.block.toLowerCase()} />
    </Sheet>
  );
}

/** Cards side by side stay cards; anything else in a row shares one sheet. */
function Row({ node }: { node: RowNode }): ReactNode {
  const inSheet = useContext(InSheet);
  const figures = node.children.every((child) => child.type === "stat" || child.type === "pending");
  const cells = (
    <div className="ac-row" data-figures={figures || undefined} data-count={node.children.length}>
      {node.children.map((child) => (
        <div key={child.id} className="ac-cell">
          <Block node={child} />
        </div>
      ))}
    </div>
  );
  const sheets = !inSheet && node.children.some((child) => child.type === "card");
  return sheets ? cells : <Sheet kind="row">{cells}</Sheet>;
}

function Stat({ node }: { node: StatNode }): ReactNode {
  const { lang, words } = useHost();
  const { label, value, from, better, note } = node;
  const figure = (n: number) => formatFigure(n, node, lang);
  const change = typeof value === "number" && from !== undefined ? value - from : 0;
  const direction = change > 0 ? "up" : "down";
  // The difference of two percentages is in points, not in percent.
  const amount =
    node.format === "percent" || node.format === "ratio"
      ? `${formatFigure(Math.abs(change) * (node.format === "ratio" ? 100 : 1), { format: "number" }, lang)} ${words.points}`
      : figure(Math.abs(change));
  return (
    <div className="ac-stat">
      {label !== "" && <div className="ac-quiet">{label}</div>}
      <div className="ac-figure">{typeof value === "number" ? figure(value) : value}</div>
      {from !== undefined && typeof value === "number" && (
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
