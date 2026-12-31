/**
 * A line or bar chart. The plot is laid out in percent, so it needs no measuring to be right; its
 * width only decides how many labels fit and whether bars lie down to make room for long names.
 */
import { useContext, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, PointerEvent, ReactElement, RefObject } from "react";
import { formatFigure } from "../index.js";
import type { ChartNode, Series } from "../types.js";
import { widthOf } from "./controls.js";
import { useHost } from "./host.js";
import { CardFigures, pastSeries } from "./past.js";
import { heightOf, pathOf, placeOf, plainScale, pointAt, scaleOf } from "./scale.js";
import type { Scale } from "./scale.js";
import { Sheet } from "./sheet.js";

/** Of a narrow character in the small size, in pixels. */
const CHAR = 6.6;

function useWidth(): [RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(560);
  useLayoutEffect(() => {
    const element = ref.current;
    if (element === null) return;
    const measure = () => element.clientWidth > 0 && setWidth(element.clientWidth);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

const colour = (i: number): CSSProperties => ({ color: `var(--_chart-${(i % 6) + 1})` });

interface Drawn {
  node: ChartNode;
  names: string[];
  figure: (value: number | null) => string;
}

export function Chart({ node }: { node: ChartNode }): ReactElement {
  const { lang, words } = useHost();
  const [ref, width] = useWidth();
  const past = pastSeries(node, useContext(CardFigures));
  const [asTable, setAsTable] = useState(false);
  const names = node.series.map((each, i) => each.name ?? words.series(i + 1));
  const drawn: Drawn = {
    node,
    names,
    figure: (value) => (value === null ? "—" : formatFigure(value, node, lang)),
  };
  const slot = (width - 48) / Math.max(1, node.x.length);
  const label = Math.max(0, ...node.x.map((x) => widthOf(String(x)))) * CHAR + 10;
  const lies = node.kind === "bar" && label > slot && node.x.length <= 15;
  return (
    <Sheet kind="chart" title={node.title}>
      <div className="ac-chart" data-past={past} ref={ref}>
        {asTable ? (
          <Figures {...drawn} />
        ) : lies ? (
          <LyingBars {...drawn} />
        ) : (
          <Plot {...drawn} slot={slot} every={Math.ceil(label / slot)} />
        )}
        <div className="ac-chart-foot">
          {names.length > 1 && !asTable && (
            <ul className="ac-legend">
              {names.map((name, i) => (
                <li key={i}>
                  <i data-kind={node.kind} style={colour(i)} />
                  {name}
                </li>
              ))}
            </ul>
          )}
          {!asTable && <span className="ac-quiet ac-axis">{node.xLabel}</span>}
          <button type="button" className="ac-link" onClick={() => setAsTable(!asTable)}>
            {asTable ? words.chart : words.table}
          </button>
        </div>
      </div>
    </Sheet>
  );
}

/** The figures on the axis: as the chart writes them, shortened once they are long. */
function tickText(value: number, node: ChartNode, scale: Scale, lang: string): string {
  const { format, unit } = node;
  const long = Math.max(Math.abs(scale.low), Math.abs(scale.high)) >= 10_000;
  if (!long || format === "percent" || format === "ratio") return formatFigure(value, node, lang);
  if (format === undefined || format === "number" || format === "compact")
    return formatFigure(value, { format: "compact", ...(unit !== undefined && { unit }) }, lang);
  return new Intl.NumberFormat(lang, {
    style: "currency",
    currency: format.toUpperCase(),
    currencyDisplay: "narrowSymbol",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function Plot({
  node,
  names,
  figure,
  slot,
  every,
}: Drawn & { slot: number; every: number }): ReactElement {
  const { lang } = useHost();
  const [at, setAt] = useState<number | null>(null);
  const { x, series, kind, title } = node;
  const n = x.length;
  const place = (i: number) => placeOf(i, n, kind);
  // A few single bars carry their figures themselves; then no axis is needed.
  const first = series[0];
  const capped =
    kind === "bar" &&
    series.length === 1 &&
    first!.values.every((v) => v === null || (v >= 0 && widthOf(figure(v)) * CHAR + 6 < slot));
  const scale = capped ? plainScale(first!.values) : scaleOf(node);

  const read = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width > 0) setAt(pointAt(((event.clientX - box.left) / box.width) * 100, n, kind));
  };
  const move = (event: KeyboardEvent) => {
    const now = at ?? (event.key === "ArrowLeft" ? n : -1);
    const next = { ArrowLeft: now - 1, ArrowRight: now + 1, Home: 0, End: n - 1 }[event.key];
    if (event.key === "Escape") setAt(null);
    if (next === undefined) return;
    event.preventDefault();
    setAt(Math.max(0, Math.min(n - 1, next)));
  };
  const said =
    at === null
      ? undefined
      : `${x[at]}: ${series.map((s, i) => `${series.length > 1 ? `${names[i]} ` : ""}${figure(s.values[at] ?? null)}`).join(", ")}`;
  return (
    <div className="ac-plot" data-capped={capped || undefined}>
      {!capped && (
        <div className="ac-ticks" aria-hidden="true">
          {[...scale.ticks].reverse().map((tick) => (
            <span key={tick}>{tickText(tick, node, scale, lang)}</span>
          ))}
        </div>
      )}
      <div
        className="ac-area"
        role="slider"
        tabIndex={0}
        aria-label={title ?? names.join(", ")}
        aria-valuemin={1}
        aria-valuemax={n}
        aria-valuenow={(at ?? 0) + 1}
        aria-valuetext={said}
        onPointerMove={read}
        onPointerDown={read}
        onPointerLeave={() => setAt(null)}
        onKeyDown={move}
        onBlur={() => setAt(null)}
      >
        {scale.ticks.map((tick) => (
          <div
            key={tick}
            className="ac-grid"
            data-zero={tick === 0 || undefined}
            style={{ bottom: `${heightOf(tick, scale)}%` }}
          />
        ))}
        {at !== null && kind === "line" && (
          <div className="ac-cross" style={{ left: `${place(at)}%` }} />
        )}
        {kind === "line" ? (
          <Lines series={series} scale={scale} at={at} />
        ) : (
          x.map((_, i) => (
            <div
              key={i}
              className="ac-band"
              data-dim={(at !== null && at !== i) || undefined}
              style={{ left: `${(i / n) * 100}%`, width: `${100 / n}%` }}
            >
              {series.map((each, s) => {
                const value = each.values[i] ?? null;
                const zero = heightOf(Math.max(scale.low, Math.min(scale.high, 0)), scale);
                const end = value === null ? zero : heightOf(value, scale);
                return (
                  <div key={s} className="ac-bar" style={colour(s)}>
                    <i
                      data-below={end < zero || undefined}
                      style={{
                        bottom: `${Math.min(zero, end)}%`,
                        height: `${Math.abs(end - zero)}%`,
                      }}
                    />
                    {capped && value !== null && (
                      <span style={{ bottom: `${end}%` }}>{figure(value)}</span>
                    )}
                  </div>
                );
              })}
            </div>
          ))
        )}
        {at !== null && !capped && (
          <div
            className="ac-tip"
            aria-hidden="true"
            style={
              place(at) < 50
                ? { left: `calc(${place(at)}% + 12px)` }
                : { right: `calc(${100 - place(at)}% + 12px)` }
            }
          >
            <div className="ac-quiet">{x[at]}</div>
            {series.map((each, i) => (
              <div key={i}>
                <i data-kind="line" style={colour(i)} />
                <strong>{figure(each.values[at] ?? null)}</strong>
                {series.length > 1 && <span className="ac-quiet">{names[i]}</span>}
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="ac-names" aria-hidden="true">
        {x.map(
          (name, i) =>
            i % every === 0 && (
              <span
                key={i}
                data-end={
                  kind === "line" && n > 1
                    ? i === 0
                      ? "left"
                      : i === n - 1
                        ? "right"
                        : undefined
                    : undefined
                }
                style={{ left: `${place(i)}%` }}
              >
                {name}
              </span>
            ),
        )}
      </div>
    </div>
  );
}

function Lines({
  series,
  scale,
  at,
}: {
  series: Series[];
  scale: Scale;
  at: number | null;
}): ReactElement {
  /** The points that need a mark: the one being read, the last, and any with no line to it. */
  const marked = (values: Series["values"], i: number) =>
    i === at ||
    (at === null && i === values.length - 1) ||
    ((values[i - 1] ?? null) === null && (values[i + 1] ?? null) === null);
  return (
    <>
      <svg className="ac-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {series.map((each, i) => (
          <path key={i} d={pathOf(each.values, scale)} style={colour(i)} />
        ))}
      </svg>
      {series.map((each, s) =>
        each.values.map(
          (value, i) =>
            value !== null &&
            marked(each.values, i) && (
              <i
                key={`${s}-${i}`}
                className="ac-dot"
                style={{
                  ...colour(s),
                  left: `${placeOf(i, each.values.length, "line")}%`,
                  bottom: `${heightOf(value, scale)}%`,
                }}
              />
            ),
        ),
      )}
    </>
  );
}

/** Bars from left to right, each with its name before it and its figure behind it. */
function LyingBars({ node, figure }: Drawn): ReactElement {
  const values = node.series.flatMap((each) => each.values.map((value) => value ?? 0));
  const low = Math.min(0, ...values);
  // No axis stands under them, so the longest bar may take the whole length.
  const scale = { low, high: Math.max(0, ...values) || (low === 0 ? 1 : 0) };
  const zero = heightOf(0, scale);
  return (
    <dl className="ac-lying">
      {node.x.map((name, i) => (
        <div key={i}>
          <dt style={{ gridRow: `1 / span ${node.series.length}` }}>{name}</dt>
          {node.series.map((each, s) => {
            const value = each.values[i] ?? null;
            const end = value === null ? zero : heightOf(value, scale);
            return (
              <dd key={s}>
                <span className="ac-track">
                  <i
                    data-below={end < zero || undefined}
                    style={{
                      ...colour(s),
                      left: `${Math.min(zero, end)}%`,
                      width: `${Math.abs(end - zero)}%`,
                    }}
                  />
                </span>
                <span>{figure(value)}</span>
              </dd>
            );
          })}
        </div>
      ))}
    </dl>
  );
}

function Figures({ node, names, figure }: Drawn): ReactElement {
  return (
    <div className="ac-table" data-figures>
      <table>
        <thead>
          <tr>
            <th>{node.xLabel}</th>
            {names.map((name, i) => (
              <th key={i}>
                {node.series.length > 1 || node.series[i]!.name !== undefined ? name : ""}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {node.x.map((x, i) => (
            <tr key={i}>
              <td>{x}</td>
              {node.series.map((each, s) => (
                <td key={s}>{figure(each.values[i] ?? null)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
