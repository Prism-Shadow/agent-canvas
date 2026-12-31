/** The few marks the blocks use, 16 by 16, in the colour of the text around them. */
import type { ReactElement } from "react";
import type { Tone } from "../types.js";

function Icon({ d }: { d: string }): ReactElement {
  return (
    <svg className="ac-icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

const TONES: Record<Tone, string> = {
  info: "M8 1.75a6.25 6.25 0 1 0 0 12.5a6.25 6.25 0 0 0 0-12.5M8 7.25v3.5M8 5v.01",
  success: "M8 1.75a6.25 6.25 0 1 0 0 12.5a6.25 6.25 0 0 0 0-12.5M5.25 8.25l1.9 1.9 3.6-4",
  warning: "M8 2.25l6.25 11.25H1.75zM8 6.5v3M8 11.5v.01",
  danger: "M5.4 1.75h5.2l3.65 3.65v5.2l-3.65 3.65H5.4L1.75 10.6V5.4zM8 4.75v3.75M8 11v.01",
};

export const ToneIcon = ({ tone }: { tone: Tone }) => <Icon d={TONES[tone]} />;
export const ArrowIcon = ({ direction }: { direction: "up" | "down" }) => (
  <Icon d={direction === "up" ? "M8 13V3M4 7l4-4 4 4" : "M8 3v10M4 9l4 4 4-4"} />
);
export const ChevronIcon = () => <Icon d="M6 3.5L10.5 8 6 12.5" />;
