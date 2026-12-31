/**
 * Plays a recorded reply. The files in ./replies hold each piece a model sent, with its time in
 * milliseconds; they are played at a quarter of their speed, so that one can watch.
 */
export async function play({ pieces }, show, speed = 0.25) {
  const start = performance.now();
  let text = "";
  for (const [ms, piece] of pieces) {
    const wait = start + ms / speed - performance.now();
    if (wait > 0) await new Promise((next) => setTimeout(next, wait));
    text += piece;
    show(text, true);
  }
  show(text, false);
}
