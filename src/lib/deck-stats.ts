export type Color = "W" | "U" | "B" | "R" | "G";
export const COLORS: Color[] = ["W", "U", "B", "R", "G"];

/** Una carta es tierra si su (primera) cara lo es: las de doble cara "hechizo // tierra" cuentan como hechizo. */
function isLand(typeLine: string): boolean {
  return /\bLand\b/.test(typeLine.split("//")[0]);
}

/** Curva de maná: 8 posiciones (0 a 6 y 7+), sin tierras, multiplicada por la cantidad. */
export function manaCurve(cards: { manaValue: number; typeLine: string; quantity: number }[]): number[] {
  const curve = Array<number>(8).fill(0);
  for (const c of cards) {
    if (isLand(c.typeLine)) continue;
    curve[Math.min(7, Math.max(0, Math.floor(c.manaValue)))] += c.quantity;
  }
  return curve;
}

/** Cuántas cartas aportan a cada color de identidad. */
export function colorPips(cards: { colorIdentity: string[]; quantity: number }[]): Record<Color, number> {
  const pips: Record<Color, number> = { W: 0, U: 0, B: 0, R: 0, G: 0 };
  for (const c of cards) {
    for (const k of c.colorIdentity) if (k in pips) pips[k as Color] += c.quantity;
  }
  return pips;
}
