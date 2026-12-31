export interface Recording {
  question: string;
  /** Milliseconds since the first piece, and its text. */
  pieces: (string | number)[][];
}
export function play(
  recording: Recording,
  show: (text: string, streaming: boolean) => void,
  speed?: number,
): Promise<void>;
