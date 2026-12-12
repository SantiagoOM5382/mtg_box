/** Símbolos de maná y de reglas ({T}, {2}{U}…) con los SVG oficiales que sirve Scryfall. */

export type Segment =
  | { type: "text"; value: string }
  | { type: "symbol"; code: string; url: string; label: string };

const BASE = "https://svgs.scryfall.io/card-symbols/";

const LABELS: Record<string, string> = {
  T: "girar",
  Q: "enderezar",
  W: "maná blanco",
  U: "maná azul",
  B: "maná negro",
  R: "maná rojo",
  G: "maná verde",
  C: "maná incoloro",
  S: "maná de nieve",
  E: "energía",
};

export function symbolUrl(code: string): string {
  return `${BASE}${code.replaceAll("/", "")}.svg`;
}

function label(code: string): string {
  if (LABELS[code]) return LABELS[code];
  if (/^(\d+|X|Y|Z)$/.test(code)) return `${code} genérico`;
  return code;
}

export function parseSymbols(text: string): Segment[] {
  const out: Segment[] = [];
  const re = /\{([^}]+)\}/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > last) out.push({ type: "text", value: text.slice(last, m.index) });
    const code = m[1].toUpperCase();
    out.push({ type: "symbol", code, url: symbolUrl(code), label: label(code) });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ type: "text", value: text.slice(last) });
  return out;
}
