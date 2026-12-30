/** How a figure is written: `Intl` in the reader's language, a short currency sign, a true minus. */
import type { Figure } from "./types.js";

/** For a figure that is not known: it is never shown as zero. */
export const UNKNOWN = "—";

const formats = new Map<string, Intl.NumberFormat | null>();

function numberFormat(lang: string, options: Intl.NumberFormatOptions): Intl.NumberFormat | null {
  const key = `${lang} ${JSON.stringify(options)}`;
  let format = formats.get(key);
  if (format === undefined) {
    try {
      format = new Intl.NumberFormat(lang, options);
    } catch {
      format = null;
    }
    formats.set(key, format);
  }
  return format;
}

let currencies: ReadonlySet<string> | undefined;

function isCurrency(format: string): boolean {
  if (!/^[a-z]{3}$/i.test(format)) return false;
  try {
    currencies ??= new Set(Intl.supportedValuesOf("currency"));
    return currencies.has(format.toUpperCase());
  } catch {
    return true;
  }
}

export const isFormat = (format: string): boolean =>
  ["number", "compact", "percent", "ratio"].includes(format) || isCurrency(format);

export function formatFigure(
  value: number,
  { format = "number", unit }: Figure,
  lang = "en",
): string {
  if (!Number.isFinite(value)) return UNKNOWN;
  // -0 and what is left over from binary fractions read as 0.
  const number = Number((format === "ratio" ? value * 100 : value).toPrecision(12)) + 0;
  const small = number !== 0 && Math.abs(number) < 0.01;
  const options: Intl.NumberFormatOptions = { maximumFractionDigits: small ? 4 : 2 };
  if (isCurrency(format)) {
    options.style = "currency";
    options.currency = format.toUpperCase();
    options.currencyDisplay = "narrowSymbol";
    if (Number.isInteger(number)) {
      options.minimumFractionDigits = 0;
      options.maximumFractionDigits = 0;
    } else if (!small) delete options.maximumFractionDigits;
  } else if (format === "compact") {
    options.notation = "compact";
    options.maximumFractionDigits = 1;
  }
  const text = (numberFormat(lang, options) ?? numberFormat("en", options))?.format(number);
  const written = (text ?? String(number)).replace("-", "−");
  return withUnit(format === "percent" || format === "ratio" ? `${written}%` : written, unit);
}

/** "3 days", "20°C", "3天": a word is set apart, a sign and a Chinese unit are not. */
export function withUnit(text: string, unit: string | undefined): string {
  if (unit === undefined) return text;
  return /^[\p{Script=Latin}\p{Script=Greek}]/u.test(unit) ? `${text} ${unit}` : `${text}${unit}`;
}
