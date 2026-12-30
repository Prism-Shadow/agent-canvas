/** Plays a reply the way a model writes it: a few characters at a time. */
export async function play(text, show, { size = 6, everyMs = 24 } = {}) {
  for (let end = size; end < text.length; end += size) {
    show(text.slice(0, end), true);
    await new Promise((next) => setTimeout(next, everyMs));
  }
  show(text, false);
}
