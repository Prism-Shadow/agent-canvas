/** What a host fills so that the reader can run a command where the agent runs its own. */

/** One for one reply, kept the same between renders. */
export interface TerminalHost {
  /** Where a command runs, as the reader should read it: "~/site on build-box". Shown as given. */
  place?: string;
  /** What he should know before he runs one, such as that a sign-in will not last. Shown as given. */
  note?: string;
  /**
   * Called only out of the reader's own click or key, with exactly the text he sees. Rejects with an
   * Error whose message he can read.
   */
  start(
    command: string,
    at: { /** The block's place in the reply. */ block: string; columns: number; rows: number },
    on: TerminalEvents,
  ): Promise<TerminalRun>;
  /**
   * What he started from this block before, still going or ended and still known; null if nothing.
   * Starts nothing. What was printed so far comes first, as a picture of the screen: a terminal would
   * answer the questions in the raw output a second time.
   */
  find?(block: string, on: TerminalEvents): Promise<TerminalRun | null>;
}

export interface TerminalEvents {
  output(data: string | Uint8Array): void;
  /** Once, and last. */
  end(end: TerminalEnd): void;
}

export interface TerminalEnd {
  reason: "exit" | "stopped" | "lost";
  /** Null unless it ended by itself. */
  code: number | null;
}

export interface TerminalRun {
  command: string;
  write(data: string): void;
  resize(columns: number, rows: number): void;
  stop(): void;
  /** The card left the page. The command runs on. */
  leave(): void;
}
