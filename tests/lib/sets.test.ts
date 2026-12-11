import { describe, expect, it } from "vitest";
import { buildChecklist, cardKey, extrasOutsideMain, isMainSetNumber, mainSetCards } from "@/lib/sets";
import type { CardData } from "@/lib/scryfall";

function card(cn: string, over: Partial<CardData> = {}): CardData {
  return {
    scryfallId: `id-${cn}`,
    oracleId: `oracle-${cn}`,
    name: `Carta ${cn}`,
    setCode: "fin",
    setName: "Final Fantasy",
    collectorNumber: cn,
    rarity: "common",
    colors: [],
    colorIdentity: [],
    typeLine: "Creature",
    manaValue: 1,
    finishes: ["nonfoil"],
    imageSmall: null,
    imageNormal: null,
    priceUsd: null,
    priceUsdFoil: null,
    oracleText: null,
    legalities: {},
    releasedAt: null,
    ...over,
  };
}

describe("isMainSetNumber", () => {
  it("acepta números simples y rechaza variantes con letras o ceros", () => {
    expect(isMainSetNumber("12", null)).toBe(true);
    expect(isMainSetNumber("99b", null)).toBe(false);
    expect(isMainSetNumber("★5", null)).toBe(false);
    expect(isMainSetNumber("0", null)).toBe(false);
  });
  it("respeta el tamaño impreso cuando existe", () => {
    expect(isMainSetNumber("309", 309)).toBe(true);
    expect(isMainSetNumber("310", 309)).toBe(false);
  });
});

describe("mainSetCards", () => {
  it("filtra, quita números repetidos y ordena numéricamente", () => {
    const out = mainSetCards([card("10"), card("2"), card("99b"), card("2"), card("1")], null);
    expect(out.map((c) => c.collectorNumber)).toEqual(["1", "2", "10"]);
  });
});

describe("buildChecklist", () => {
  it("marca como tenida la carta si tengo cualquier versión (por oracle_id) y suma cantidades", () => {
    const main = [card("1"), card("2"), card("3", { oracleId: null, name: "Sin Oracle" })];
    const owned = new Map([
      [cardKey(main[0]), 3],
      ["Sin Oracle", 1],
    ]);
    const r = buildChecklist(main, owned);
    expect(r.total).toBe(3);
    expect(r.ownedCount).toBe(2);
    expect(r.rows.map((x) => x.quantity)).toEqual([3, 0, 1]);
  });
});

describe("extrasOutsideMain", () => {
  it("agrupa por carta las que tengo de la expansión que no están en el set principal", () => {
    const main = [card("1")];
    const owned = [
      { oracleId: "oracle-1", name: "Carta 1", quantity: 2, imageSmall: null, collectorNumber: "1" },
      { oracleId: "seph", name: "Sephiroth", quantity: 1, imageSmall: "a.jpg", collectorNumber: "553" },
      { oracleId: "seph", name: "Sephiroth", quantity: 2, imageSmall: "b.jpg", collectorNumber: "505" },
    ];
    expect(extrasOutsideMain(main, owned)).toEqual([
      { key: "seph", name: "Sephiroth", quantity: 3, imageSmall: "a.jpg", numbers: ["553", "505"] },
    ]);
  });
});
