import { afterEach, describe, expect, it, vi } from "vitest";
import normal from "../fixtures/scryfall/normal.json";
import dfc from "../fixtures/scryfall/dfc.json";
import split from "../fixtures/scryfall/split.json";
import normalEs from "../fixtures/scryfall/normal-es.json";
import notFound from "../fixtures/scryfall/not-found.json";
import { CARD_LANGS, isCardLang, mapCardDetail, priceFor } from "@/lib/card-detail";
import { LANGUAGES } from "@/db/schema";
import { getCardDetail } from "@/lib/scryfall";

afterEach(() => vi.unstubAllGlobals());

const esReal = { ...normalEs, image_status: "highres_scan" };

describe("mapCardDetail", () => {
  it("carta normal: una cara con coste, texto e imagen grande", () => {
    const d = mapCardDetail(normal, null);
    expect(d.faces).toHaveLength(1);
    expect(d.faces[0]).toMatchObject({ name: "Lightning Bolt", manaCost: "{R}", typeLine: "Instant" });
    expect(d.faces[0].oracleText).toContain("3 damage");
    expect(d.faces[0].imageLarge).toContain("/large/");
    expect(d.faces[0].artCrop).toContain("/art_crop/");
    expect(d.flippable).toBe(false);
    expect(d).toMatchObject({ setCode: "m11", collectorNumber: "149", artist: "Christopher Moeller", lang: "en" });
    expect(d.legalities.commander).toBe("legal");
  });

  it("doble cara con imagen propia en cada cara: se puede voltear", () => {
    const d = mapCardDetail(dfc, null);
    expect(d.faces).toHaveLength(2);
    expect(d.flippable).toBe(true);
    expect(d.faces[0].imageLarge).not.toBe(d.faces[1].imageLarge);
    expect(d.faces[1].imageLarge).toContain("/large/");
  });

  it("split: dos caras que comparten la imagen de la carta, sin voltear", () => {
    const d = mapCardDetail(split, null);
    expect(d.faces.map((f) => f.name)).toEqual(["Fire", "Ice"]);
    expect(d.flippable).toBe(false);
    expect(d.faces[0].imageLarge).toBe(split.image_uris.large);
    expect(d.faces[1].imageLarge).toBe(split.image_uris.large);
  });

  it("con la edición en español usa su nombre, tipo, texto e imágenes", () => {
    const d = mapCardDetail(normal, esReal);
    expect(d.lang).toBe("es");
    expect(d.faces[0]).toMatchObject({
      printedName: "Relámpago",
      printedTypeLine: "Instantáneo",
      name: "Lightning Bolt",
    });
    expect(d.faces[0].printedText).toContain("Relámpago hace 3 puntos de daño");
    expect(d.faces[0].oracleText).toContain("3 damage");
    expect(d.faces[0].imageLarge).toBe(normalEs.image_uris.large);
  });

  it("si la edición en español no trae texto impreso, deja el inglés", () => {
    const sinTexto: Record<string, unknown> = { ...esReal };
    delete sinTexto.printed_text;
    const d = mapCardDetail(normal, sinTexto);
    expect(d.faces[0].printedText).toBeNull();
    expect(d.faces[0].printedName).toBe("Relámpago");
  });

  it("si la imagen en español es un marcador, se queda con las inglesas", () => {
    const d = mapCardDetail(normal, normalEs);
    expect(d.faces[0].imageLarge).toBe(normal.image_uris.large);
  });
});

describe("getCardDetail", () => {
  it("en inglés hace una sola llamada", async () => {
    const fn = vi.fn(async () => new Response(JSON.stringify(normal), { status: 200 }));
    vi.stubGlobal("fetch", fn);
    const d = await getCardDetail(normal.id, "en");
    expect(d?.faces[0].name).toBe("Lightning Bolt");
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("en español pide también la edición localizada", async () => {
    const fn = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(normal), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(esReal), { status: 200 }));
    vi.stubGlobal("fetch", fn);
    const d = await getCardDetail(normal.id, "es");
    expect(fn).toHaveBeenCalledTimes(2);
    expect(String(fn.mock.calls[1][0])).toContain("/cards/m11/149/es");
    expect(d?.faces[0].printedName).toBe("Relámpago");
  });

  it("si no hay edición localizada sigue con la inglesa", async () => {
    const fn = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(normal), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(notFound), { status: 404 }));
    vi.stubGlobal("fetch", fn);
    const d = await getCardDetail(normal.id, "es");
    expect(d?.lang).toBe("en");
    expect(d?.faces[0].printedName).toBeNull();
  });

  it("devuelve null si la carta no existe", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(notFound), { status: 404 })));
    expect(await getCardDetail(normal.id, "es")).toBeNull();
  });
});

describe("isCardLang", () => {
  it("solo acepta los idiomas que la app guarda", () => {
    expect(isCardLang("es")).toBe(true);
    expect(isCardLang("zhs")).toBe(true);
    expect(isCardLang("aa")).toBe(false);
    expect(isCardLang("ES")).toBe(false);
  });
  it("coincide con los idiomas de la base de datos", () => {
    expect([...CARD_LANGS]).toEqual([...LANGUAGES]);
  });
});

describe("priceFor", () => {
  const prices = { usd: "1.00", usdFoil: "5.00", usdEtched: "9.00" };
  it("cada acabado usa su propio precio", () => {
    expect(priceFor(prices, "nonfoil")).toBe("1.00");
    expect(priceFor(prices, "foil")).toBe("5.00");
    expect(priceFor(prices, "etched")).toBe("9.00");
  });
  it("si no hay precio etched, usa el foil como referencia", () => {
    expect(priceFor({ ...prices, usdEtched: null }, "etched")).toBe("5.00");
  });
});
