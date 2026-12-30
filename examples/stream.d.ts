export function play(
  text: string,
  show: (text: string, streaming: boolean) => void,
  options?: { size?: number; everyMs?: number },
): Promise<void>;
