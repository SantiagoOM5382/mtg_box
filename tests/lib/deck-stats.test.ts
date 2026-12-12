import { describe, expect, it } from "vitest";
import { colorPips, manaCurve } from "@/lib/deck-stats";

describe("manaCurve", () => {
  it("una tierra no cuenta", () => {
    expect(manaCurve([{ manaValue: 0, typeLine: "Basic Land — Forest", quantity: 10 }])).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
  });
  it("manaValue 9 cae en la posición 7", () => {
    expect(manaCurve([{ manaValue: 9, typeLine: "Creature — Eldrazi", quantity: 1 }])[7]).toBe(1);
  });
  it("la cantidad multiplica", () => {
    expect(manaCurve([{ manaValue: 1, typeLine: "Instant", quantity: 4 }])[1]).toBe(4);
  });
  it("una tierra de doble cara con hechizo cuenta por su cara de hechizo", () => {
    expect(manaCurve([{ manaValue: 3, typeLine: "Sorcery // Land", quantity: 1 }])[3]).toBe(1);
  });
});

describe("colorPips", () => {
  it("una carta W/U suma a W y a U", () => {
    expect(colorPips([{ colorIdentity: ["W", "U"], quantity: 2 }])).toEqual({ W: 2, U: 2, B: 0, R: 0, G: 0 });
  });
});
