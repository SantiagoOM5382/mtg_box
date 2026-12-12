import { describe, expect, it } from "vitest";
import { parseSymbols, symbolUrl } from "@/lib/symbols";

const BASE = "https://svgs.scryfall.io/card-symbols/";

describe("symbolUrl", () => {
  it("quita las barras de los símbolos híbridos", () => {
    expect(symbolUrl("W/U")).toBe(`${BASE}WU.svg`);
    expect(symbolUrl("2/W")).toBe(`${BASE}2W.svg`);
    expect(symbolUrl("T")).toBe(`${BASE}T.svg`);
  });
});

describe("parseSymbols", () => {
  it("parte un coste de maná en símbolos", () => {
    const s = parseSymbols("{2}{U}{U}");
    expect(s).toHaveLength(3);
    expect(s.map((x) => (x.type === "symbol" ? x.url : x.value))).toEqual([
      `${BASE}2.svg`,
      `${BASE}U.svg`,
      `${BASE}U.svg`,
    ]);
  });

  it("intercala texto y símbolos en el texto de reglas", () => {
    expect(parseSymbols("{T}: Add {G}.")).toEqual([
      { type: "symbol", code: "T", url: `${BASE}T.svg`, label: "girar" },
      { type: "text", value: ": Add " },
      { type: "symbol", code: "G", url: `${BASE}G.svg`, label: "maná verde" },
      { type: "text", value: "." },
    ]);
  });

  it("nombra los símbolos en español", () => {
    const label = (t: string) => {
      const [s] = parseSymbols(t);
      return s.type === "symbol" ? s.label : null;
    };
    expect(label("{W}")).toBe("maná blanco");
    expect(label("{U}")).toBe("maná azul");
    expect(label("{B}")).toBe("maná negro");
    expect(label("{R}")).toBe("maná rojo");
    expect(label("{C}")).toBe("maná incoloro");
    expect(label("{3}")).toBe("3 genérico");
    expect(label("{X}")).toBe("X genérico");
    expect(label("{W/P}")).toBe("W/P");
  });

  it("deja el texto sin símbolos en un solo segmento", () => {
    expect(parseSymbols("Flying")).toEqual([{ type: "text", value: "Flying" }]);
    expect(parseSymbols("")).toEqual([]);
  });
});
