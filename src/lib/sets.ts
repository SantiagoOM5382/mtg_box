import type { CardData } from "./scryfall";

/** Clave para reconocer "la misma carta" en distintas versiones. */
export function cardKey(c: { oracleId: string | null; name: string }): string {
  return c.oracleId ?? c.name;
}

/** Número de colección del set principal: solo dígitos, desde 1 y hasta el tamaño impreso si se conoce. */
export function isMainSetNumber(cn: string, printedSize: number | null): boolean {
  if (!/^\d+$/.test(cn)) return false;
  const n = Number(cn);
  return n >= 1 && (printedSize === null || n <= printedSize);
}

export function mainSetCards(prints: CardData[], printedSize: number | null): CardData[] {
  const byNumber = new Map<string, CardData>();
  for (const p of prints) {
    if (isMainSetNumber(p.collectorNumber, printedSize) && !byNumber.has(p.collectorNumber)) {
      byNumber.set(p.collectorNumber, p);
    }
  }
  return [...byNumber.values()].sort((a, b) => Number(a.collectorNumber) - Number(b.collectorNumber));
}

export type ChecklistRow = { card: CardData; quantity: number };

export function buildChecklist(
  main: CardData[],
  owned: Map<string, number>,
): { rows: ChecklistRow[]; ownedCount: number; total: number } {
  const rows = main.map((card) => ({ card, quantity: owned.get(cardKey(card)) ?? 0 }));
  return { rows, ownedCount: rows.filter((r) => r.quantity > 0).length, total: rows.length };
}

type OwnedRow = {
  oracleId: string | null;
  name: string;
  quantity: number;
  imageSmall: string | null;
  collectorNumber: string;
};

export type ExtraCard = { key: string; name: string; quantity: number; imageSmall: string | null; numbers: string[] };

/** Cartas que tengo de la expansión pero que no están en su set principal (mazos de inicio, promos, etc.). */
export function extrasOutsideMain(main: CardData[], owned: OwnedRow[]): ExtraCard[] {
  const mainKeys = new Set(main.map(cardKey));
  const extras = new Map<string, ExtraCard>();
  for (const r of owned) {
    const key = cardKey(r);
    if (mainKeys.has(key)) continue;
    const e = extras.get(key);
    if (e) {
      e.quantity += r.quantity;
      if (!e.numbers.includes(r.collectorNumber)) e.numbers.push(r.collectorNumber);
    } else {
      extras.set(key, { key, name: r.name, quantity: r.quantity, imageSmall: r.imageSmall, numbers: [r.collectorNumber] });
    }
  }
  return [...extras.values()];
}
