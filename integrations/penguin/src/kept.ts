/** What a reader entered in a reply, kept in the browser until it is one of the oldest. */
import type { Values } from "@prismshadow/agent-canvas";

const KEY = "agent-canvas";
const REPLIES = 100;

/** Storage can be full, blocked or edited by hand: then nothing is kept, and the reply works on. */
function read(): Record<string, Values> {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return typeof kept === "object" && kept !== null ? (kept as Record<string, Values>) : {};
  } catch {
    return {};
  }
}

export const keptFor = (reply: string) => ({
  load: (): Values | undefined => read()[reply],
  save(values: Values): void {
    const { [reply]: _, ...others } = read();
    const entries = [...Object.entries(others), [reply, values]].slice(-REPLIES);
    try {
      localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(entries)));
    } catch {
      // Nothing is kept.
    }
  },
});
