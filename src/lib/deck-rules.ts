import type { DeckFormat, DeckZone } from "@/db/schema";

export type DeckRuleCard = {
  zone: DeckZone;
  quantity: number;
  oracleId: string | null;
  name: string;
  typeLine: string;
  colorIdentity: string[];
  legalities: Record<string, string> | null;
};

export const FORMAT_LABEL: Record<DeckFormat, string> = { commander: "Commander", standard: "Standard" };

export const ZONE_LABEL: Record<DeckZone, string> = { commander: "Comandante", main: "Principal", side: "Banquillo" };

export function deckCounts(cards: DeckRuleCard[]): Record<DeckZone, number> {
  const out: Record<DeckZone, number> = { commander: 0, main: 0, side: 0 };
  for (const c of cards) out[c.zone] += c.quantity;
  return out;
}

const isBasicLand = (c: DeckRuleCard) => /\bBasic\b/.test(c.typeLine) && /\bLand\b/.test(c.typeLine);

/** Copias por carta (mismo oracle_id = misma carta), sin tierras básicas. */
function copiesByCard(cards: DeckRuleCard[]) {
  const map = new Map<string, { name: string; qty: number }>();
  for (const c of cards) {
    if (isBasicLand(c)) continue;
    const key = c.oracleId ?? c.name;
    const e = map.get(key) ?? { name: c.name, qty: 0 };
    e.qty += c.quantity;
    map.set(key, e);
  }
  return [...map.values()];
}

const names = (cards: { name: string }[]) => [...new Set(cards.map((c) => c.name))].join(", ");

/** Avisos sobre el mazo según su formato. No bloquean: solo informan. */
export function validateDeck(format: DeckFormat, cards: DeckRuleCard[]): string[] {
  const w: string[] = [];
  const count = deckCounts(cards);
  const commanders = cards.filter((c) => c.zone === "commander");

  if (format === "commander") {
    if (count.commander === 0) w.push("Elige un comandante.");
    if (count.commander > 2) w.push(`Un mazo de Commander tiene 1 o 2 comandantes (llevas ${count.commander}).`);
    const total = count.commander + count.main;
    if (total !== 100) w.push(`Un mazo de Commander tiene 100 cartas contando el comandante (llevas ${total}).`);
    if (count.side > 0) w.push("Commander no usa banquillo: pasa esas cartas al mazo principal o quítalas.");

    const dups = copiesByCard(cards).filter((x) => x.qty > 1);
    if (dups.length) {
      w.push(`Commander permite una sola copia de cada carta: ${dups.map((d) => `${d.name} (${d.qty})`).join(", ")}.`);
    }

    const notLegendary = commanders.filter((c) => !/Legendary/.test(c.typeLine) || !/Creature/.test(c.typeLine));
    if (notLegendary.length) w.push(`El comandante debe ser una criatura legendaria: ${names(notLegendary)}.`);

    if (commanders.length) {
      const identity = new Set(commanders.flatMap((c) => c.colorIdentity));
      const outside = cards.filter((c) => c.zone !== "commander" && c.colorIdentity.some((col) => !identity.has(col)));
      if (outside.length) w.push(`Fuera de la identidad de color del comandante: ${names(outside)}.`);
    }
  } else {
    if (count.main < 60) w.push(`El mazo principal de Standard necesita al menos 60 cartas (llevas ${count.main}).`);
    if (count.side > 15) w.push(`El banquillo de Standard admite hasta 15 cartas (llevas ${count.side}).`);
    if (commanders.length) {
      w.push(`Standard no tiene comandante: pasa ${names(commanders)} al mazo principal o quítalo.`);
    }
    const over = copiesByCard(cards).filter((x) => x.qty > 4);
    if (over.length) {
      w.push(`Standard permite hasta 4 copias de cada carta: ${over.map((d) => `${d.name} (${d.qty})`).join(", ")}.`);
    }
  }

  // Sin datos de legalidad (cartas viejas aún sin completar) no se avisa.
  const illegal = cards.filter((c) => c.legalities && c.legalities[format] && c.legalities[format] !== "legal");
  if (illegal.length) w.push(`No legales en ${FORMAT_LABEL[format]}: ${names(illegal)}.`);

  return w;
}
