/** What every block needs from the reply around it. */
import { createContext, useContext } from "react";
import type { ComponentType } from "react";
import type { Value, Values } from "../types.js";
import type { TerminalHost } from "./terminal-host.js";
import type { Words } from "./words.js";

export interface MarkdownProps {
  text: string;
  streaming: boolean;
}

export interface Host {
  lang: string;
  words: Words;
  streaming: boolean;
  /** Sends what the reader answers; undefined when this reply takes no answer. */
  say: ((text: string) => void) | undefined;
  change: (name: string, value: Value) => void;
  /** What the reader entered, and what a block keeps of itself under `#<id>`. */
  changed: Values;
  terminal: TerminalHost | undefined;
  open: (href: string) => void;
  Markdown: ComponentType<MarkdownProps>;
}

export const HostContext = createContext<Host | null>(null);

export function useHost(): Host {
  const host = useContext(HostContext);
  if (host === null) throw new Error("A block is drawn outside <AgentCanvas>.");
  return host;
}

/** Whether a sheet lies under the block already: then it draws none of its own. */
export const InSheet = createContext(false);
