import { describe, expect, it } from "vitest";
import { neighbors, stageImages, withCard } from "@/lib/viewer";

describe("neighbors", () => {
  it("da la anterior y la siguiente", () => {
    expect(neighbors(["a", "b", "c"], "b")).toEqual({ prev: "a", next: "c" });
  });
  it("en los extremos no hay vecina", () => {
    expect(neighbors(["a", "b", "c"], "a")).toEqual({ prev: null, next: "b" });
    expect(neighbors(["a", "b", "c"], "c")).toEqual({ prev: "b", next: null });
  });
  it("una clave que no está no tiene vecinas", () => {
    expect(neighbors(["a", "b"], "z")).toEqual({ prev: null, next: null });
  });
});

describe("withCard", () => {
  it("agrega la carta conservando los filtros", () => {
    expect(withCard("?q=bolt&set=m11", "x")).toBe("?q=bolt&set=m11&carta=x");
  });
  it("reemplaza la carta abierta", () => {
    expect(withCard("?carta=a&q=bolt", "b")).toBe("?q=bolt&carta=b");
  });
  it("quita la carta al cerrar", () => {
    expect(withCard("?q=bolt&carta=x", null)).toBe("?q=bolt");
    expect(withCard("?carta=x", null)).toBe("?");
    expect(withCard("", null)).toBe("?");
  });
});

describe("stageImages", () => {
  const face = (name: string, img: string) => ({ name, imageNormal: img, imageLarge: img + "L" });
  const detail = { lang: "en", flippable: true, faces: [face("Frente", "f"), face("Reverso", "r")] };

  it("una copia en otro idioma sin imagen localizada conserva su frente y usa el reverso de Scryfall", () => {
    const imgs = stageImages(detail, { lang: "es", imageNormal: "copia" })!;
    expect(imgs.map((f) => f.imageNormal)).toEqual(["copia", "r"]);
  });

  it("sin dos caras con imagen no hay volteo", () => {
    expect(stageImages({ ...detail, flippable: false }, { lang: "en", imageNormal: "x" })).toBeNull();
  });
});
