import { describe, expect, it } from "vitest";
import { parseFilters } from "@/lib/filters";

describe("parseFilters", () => {
  it("separa los colores por coma", () => {
    expect(parseFilters({ colors: "W,U" }).colors).toEqual(["W", "U"]);
  });

  it("descarta colores desconocidos", () => {
    expect(parseFilters({ colors: "W,X,c" }).colors).toEqual(["W", "C"]);
  });

  it("usa 'name' si el orden no es válido", () => {
    expect(parseFilters({ sort: "drop table" }).sort).toBe("name");
    expect(parseFilters({ sort: "price" }).sort).toBe("price");
  });

  it("ignora textos vacíos y toma el primer valor de los arreglos", () => {
    const f = parseFilters({ q: "  ", set: ["m11", "isd"], rarity: "rare" });
    expect(f.q).toBeUndefined();
    expect(f.set).toBe("m11");
    expect(f.rarity).toBe("rare");
  });

  it("trade=1 filtra las cartas para cambio", () => {
    expect(parseFilters({ trade: "1" }).trade).toBe(true);
    expect(parseFilters({}).trade).toBeUndefined();
  });
});
