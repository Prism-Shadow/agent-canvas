/**
 * Characters of a command that nobody sees, or that change the order in which the others are shown.
 * With one of them a command does something else than it seems to do.
 */
const HIDDEN =
  /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Zs}\p{Cs}\p{Co}\p{Default_Ignorable_Code_Point}\u2800]/gu;
/** Of these a reader sees what they do. */
const PLAIN = new Set([" ", "\t", "\n"]);

const nameOf = (char: string): string =>
  `U+${char.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")}`;

/** The names of those in `text`, each once: `["U+202E"]`. */
export function hiddenIn(text: string): string[] {
  const found = (text.match(HIDDEN) ?? []).filter((char) => !PLAIN.has(char));
  return [...new Set(found.map(nameOf))];
}

const replace = (text: string, by: (char: string) => string): string =>
  text.replace(HIDDEN, (char) => (PLAIN.has(char) ? char : by(char)));

/** Each of them written out, for a text that is only read. */
export const showHidden = (text: string): string => replace(text, (char) => `<${nameOf(char)}>`);

/** Without them; a space of another width becomes a plain one. */
export const withoutHidden = (text: string): string =>
  replace(text, (char) => (/\p{Zs}/u.test(char) ? " " : ""));
