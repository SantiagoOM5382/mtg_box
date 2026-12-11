import { describe, expect, it } from "vitest";
import { deckCounts, validateDeck, type DeckRuleCard } from "@/lib/deck-rules";

let n = 0;
function c(over: Partial<DeckRuleCard> = {}): DeckRuleCard {
  n++;
  return {
    zone: "main",
    quantity: 1,
    oracleId: `o${n}`,
    name: `Carta ${n}`,
    typeLine: "Creature — Elf",
    colorIdentity: ["G"],
    legalities: { commander: "legal", standard: "legal" },
    ...over,
  };
}
const forest = (q: number): DeckRuleCard =>
  c({ oracleId: "forest", name: "Forest", typeLine: "Basic Land — Forest", colorIdentity: [], quantity: q });
const commander = () =>
  c({ zone: "commander", name: "Marwyn", typeLine: "Legendary Creature — Elf Druid", colorIdentity: ["G"] });

describe("deckCounts", () => {
  it("cuenta por zona", () => {
    expect(deckCounts([commander(), forest(10), c({ zone: "side", quantity: 3 })])).toEqual({
      commander: 1,
      main: 10,
      side: 3,
    });
  });
});

describe("Commander", () => {
  it("un mazo correcto no tiene avisos", () => {
    const cards = [commander(), forest(30), ...Array.from({ length: 69 }, () => c())];
    expect(validateDeck("commander", cards)).toEqual([]);
  });

  it("avisa si no hay comandante o no son 100 cartas", () => {
    const w = validateDeck("commander", [c(), forest(10)]);
    expect(w).toContain("Elige un comandante.");
    expect(w).toContain("Un mazo de Commander tiene 100 cartas contando el comandante (llevas 11).");
  });

  it("avisa de cartas repetidas que no son tierras básicas", () => {
    const dup = c({ oracleId: "sol", name: "Sol Ring", typeLine: "Artifact", colorIdentity: [] });
    const w = validateDeck("commander", [commander(), dup, { ...dup, quantity: 1 }, forest(20)]);
    expect(w).toContain("Commander permite una sola copia de cada carta: Sol Ring (2).");
    expect(w.join(" ")).not.toContain("Forest");
  });

  it("avisa de colores fuera de la identidad del comandante", () => {
    const w = validateDeck("commander", [commander(), c({ name: "Lightning Bolt", colorIdentity: ["R"] })]);
    expect(w).toContain("Fuera de la identidad de color del comandante: Lightning Bolt.");
  });

  it("avisa si el comandante no es criatura legendaria", () => {
    const w = validateDeck("commander", [c({ zone: "commander", name: "Bosque", typeLine: "Creature — Elf" })]);
    expect(w).toContain("El comandante debe ser una criatura legendaria: Bosque.");
  });

  it("avisa de cartas no legales en el formato", () => {
    const w = validateDeck("commander", [commander(), c({ name: "Ancestral Recall", legalities: { commander: "banned" } })]);
    expect(w).toContain("No legales en Commander: Ancestral Recall.");
  });
});

describe("Standard", () => {
  it("un mazo correcto no tiene avisos", () => {
    const four = (name: string) => c({ name, oracleId: name, quantity: 4 });
    const main = [forest(24), ...Array.from({ length: 9 }, (_, i) => four(`C${i}`))];
    expect(validateDeck("standard", [...main, c({ zone: "side", quantity: 2 })])).toEqual([]);
  });

  it("avisa si el principal tiene menos de 60 o el banquillo más de 15", () => {
    const w = validateDeck("standard", [forest(20), c({ zone: "side", quantity: 16 })]);
    expect(w).toContain("El mazo principal de Standard necesita al menos 60 cartas (llevas 20).");
    expect(w).toContain("El banquillo de Standard admite hasta 15 cartas (llevas 16).");
  });

  it("avisa si hay más de 4 copias sumando principal y banquillo", () => {
    const bolt = { oracleId: "bolt", name: "Lightning Bolt" };
    const w = validateDeck("standard", [forest(56), c({ ...bolt, quantity: 4 }), c({ ...bolt, zone: "side", quantity: 1 })]);
    expect(w).toContain("Standard permite hasta 4 copias de cada carta: Lightning Bolt (5).");
  });

  it("no usa la zona de comandante", () => {
    const w = validateDeck("standard", [forest(60), commander()]);
    expect(w).toContain("Standard no tiene comandante: pasa Marwyn al mazo principal o quítalo.");
  });
});
