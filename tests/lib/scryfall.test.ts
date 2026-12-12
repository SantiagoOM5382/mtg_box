import { afterEach, describe, expect, it, vi } from "vitest";
import normal from "../fixtures/scryfall/normal.json";
import dfc from "../fixtures/scryfall/dfc.json";
import notFound from "../fixtures/scryfall/not-found.json";
import normalEs from "../fixtures/scryfall/normal-es.json";
import {
  autocomplete,
  getCard,
  getCardsByIds,
  getLocalizedPrint,
  getSet,
  getSetMainCards,
  mapScryfallCard,
  ScryfallError,
  searchNames,
  searchPrints,
} from "@/lib/scryfall";

function mockFetch(status: number, body: unknown) {
  const fn = vi.fn(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => vi.unstubAllGlobals());

describe("mapScryfallCard", () => {
  it("mapea una carta normal", () => {
    const c = mapScryfallCard(normal);
    expect(c).toMatchObject({
      scryfallId: normal.id,
      name: "Lightning Bolt",
      setCode: "m11",
      setName: "Magic 2011",
      collectorNumber: "149",
      rarity: "common",
      colors: ["R"],
      finishes: ["nonfoil", "foil"],
      priceUsd: "0.88",
      priceUsdFoil: "5.50",
      manaValue: 1,
    });
    expect(c.imageNormal).toMatch(/^https:\/\/cards\.scryfall\.io\/normal\//);
    expect(c.imageSmall).toMatch(/^https:\/\/cards\.scryfall\.io\/small\//);
  });

  it("toma imágenes y colores de la primera cara en cartas de dos caras", () => {
    const c = mapScryfallCard(dfc);
    expect(c.name).toBe("Delver of Secrets // Insectile Aberration");
    expect(c.colors).toEqual(["U"]);
    expect(c.imageNormal).toBe(dfc.card_faces[0].image_uris.normal);
    expect(c.imageSmall).toBe(dfc.card_faces[0].image_uris.small);
  });

  it("deja el precio en null cuando Scryfall no lo tiene", () => {
    const c = mapScryfallCard({ ...normal, prices: { usd: null, usd_foil: null } });
    expect(c.priceUsd).toBeNull();
    expect(c.priceUsdFoil).toBeNull();
  });
});

describe("requests a Scryfall", () => {
  it("searchPrints devuelve [] cuando no hay resultados (404)", async () => {
    mockFetch(404, notFound);
    expect(await searchPrints("zzzz")).toEqual([]);
  });

  it("searchPrints lanza ScryfallError con 429", async () => {
    mockFetch(429, { object: "error", status: 429 });
    await expect(searchPrints("bolt")).rejects.toMatchObject({ status: 429 });
    await expect(searchPrints("bolt")).rejects.toBeInstanceOf(ScryfallError);
  });

  it("reintenta si Scryfall responde 429 o 5xx de forma pasajera", async () => {
    const ok = () => new Response(JSON.stringify({ object: "list", data: [normal], has_more: false }), { status: 200 });
    const fn = vi
      .fn()
      .mockResolvedValueOnce(new Response("{}", { status: 429 }))
      .mockResolvedValueOnce(new Response("{}", { status: 503 }))
      .mockImplementation(async () => ok());
    vi.stubGlobal("fetch", fn);
    expect(await searchPrints("Hog-Monkey")).toHaveLength(1);
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("no reintenta errores que no son pasajeros (400)", async () => {
    const fn = mockFetch(400, { object: "error" });
    await expect(searchPrints("bolt")).rejects.toMatchObject({ status: 400 });
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("envía User-Agent y Accept y busca impresiones por nombre exacto", async () => {
    const fn = mockFetch(200, { object: "list", data: [normal], has_more: false });
    const prints = await searchPrints("Lightning Bolt");
    expect(prints).toHaveLength(1);
    const [url, init] = fn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain("unique=prints");
    expect(decodeURIComponent(url)).toContain('!"Lightning Bolt"');
    const headers = new Headers(init.headers);
    expect(headers.get("User-Agent")).toBe("MTGCollection/0.1");
    expect(headers.get("Accept")).toBe("application/json");
  });

  it("autocomplete no llama a Scryfall con menos de 2 letras", async () => {
    const fn = mockFetch(200, { data: [] });
    expect(await autocomplete("l")).toEqual([]);
    expect(fn).not.toHaveBeenCalled();
  });

  it("autocomplete devuelve los nombres", async () => {
    mockFetch(200, { object: "catalog", data: ["Lightning Bolt", "Lightning Helix"] });
    expect(await autocomplete("light")).toEqual(["Lightning Bolt", "Lightning Helix"]);
  });

  describe("searchNames (inglés y español)", () => {
    function route(es: { status: number; body: unknown }, en: string[]) {
      const fn = vi.fn(async (url: string) => {
        if (url.includes("/cards/autocomplete")) return new Response(JSON.stringify({ data: en }), { status: 200 });
        return new Response(JSON.stringify(es.body), { status: es.status });
      });
      vi.stubGlobal("fetch", fn);
      return fn;
    }
    const es = (name: string, printed: string) => ({ ...normal, name, printed_name: printed, lang: "es" });

    it("encuentra por el nombre en español y lo pone primero si empieza igual", async () => {
      const fn = route(
        { status: 200, body: { data: [es("Lightning Greaves", "Grebas relámpago"), es("Lightning Bolt", "Relámpago")] } },
        ["Quagmire Lamprey"],
      );
      const r = await searchNames("relamp");
      expect(r[0]).toEqual({ name: "Lightning Bolt", printedName: "Relámpago", lang: "es" });
      expect(r.map((m) => m.name)).toEqual(["Lightning Bolt", "Lightning Greaves", "Quagmire Lamprey"]);
      const esUrl = decodeURIComponent(String(fn.mock.calls.find(([u]) => !String(u).includes("autocomplete"))![0]));
      expect(esUrl).toContain("lang:es relamp");
      expect(esUrl).toContain("include_multilingual=true");
    });

    it("si lo escrito coincide con el nombre en inglés, muestra el inglés", async () => {
      route({ status: 200, body: { data: [es("Llanowar Elves", "Elfos de Llanowar")] } }, ["Llanowar Elves"]);
      expect(await searchNames("llanowar")).toEqual([{ name: "Llanowar Elves" }]);
    });

    it("sin resultados en español (404) devuelve los de inglés", async () => {
      route({ status: 404, body: notFound }, ["Lightning Bolt"]);
      expect(await searchNames("light")).toEqual([{ name: "Lightning Bolt" }]);
    });

    it("si la búsqueda en español falla, no rompe la de inglés", async () => {
      route({ status: 500, body: {} }, ["Counterspell"]);
      expect(await searchNames("counter")).toEqual([{ name: "Counterspell" }]);
    });

    it("quita la sintaxis de búsqueda que escriba la persona", async () => {
      const fn = route({ status: 404, body: notFound }, []);
      await searchNames('ka"ta:ra (x)');
      const esUrl = decodeURIComponent(String(fn.mock.calls.find(([u]) => !String(u).includes("autocomplete"))![0]));
      expect(esUrl).toContain("lang:es ka ta ra x");
    });
  });

  it("getCard mapea la carta por id", async () => {
    mockFetch(200, normal);
    expect((await getCard(normal.id)).name).toBe("Lightning Bolt");
  });
});

describe("fallas de red", () => {
  it("convierte un error de red en ScryfallError", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => {
      throw new TypeError("fetch failed");
    }));
    await expect(searchPrints("bolt")).rejects.toBeInstanceOf(ScryfallError);
    await expect(getCard("x")).rejects.toBeInstanceOf(ScryfallError);
  });

  it("convierte una respuesta que no es JSON en ScryfallError", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<html>", { status: 200 })));
    await expect(autocomplete("bolt")).rejects.toBeInstanceOf(ScryfallError);
  });
});

describe("expansiones", () => {
  it("getSet mapea la expansión y usa null si no hay printed_size", async () => {
    mockFetch(200, { object: "set", code: "fin", name: "Final Fantasy", printed_size: null, card_count: 594, released_at: "2025-06-13", icon_svg_uri: "https://svgs.scryfall.io/sets/fin.svg" });
    expect(await getSet("fin")).toEqual({
      code: "fin",
      name: "Final Fantasy",
      printedSize: null,
      releasedAt: "2025-06-13",
      iconSvg: "https://svgs.scryfall.io/sets/fin.svg",
    });
  });

  it("getSet devuelve null si la expansión no existe", async () => {
    mockFetch(404, notFound);
    expect(await getSet("zzz")).toBeNull();
  });

  it("getSetMainCards pide solo cartas de sobre sin variantes", async () => {
    const fn = mockFetch(200, { object: "list", data: [normal], has_more: false });
    const cards = await getSetMainCards("m11");
    expect(cards).toHaveLength(1);
    const url = decodeURIComponent((fn.mock.calls[0] as unknown as [string])[0]);
    expect(url).toContain("set:m11 is:booster -is:boosterfun");
    expect(url).toContain("unique=prints");
  });

  it("getSetMainCards usa todas las cartas del set si no hay cartas de sobre", async () => {
    const fn = vi.fn(async (url: string) =>
      decodeURIComponent(url).includes("is:booster")
        ? new Response(JSON.stringify(notFound), { status: 404 })
        : new Response(JSON.stringify({ object: "list", data: [normal], has_more: false }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fn);
    expect(await getSetMainCards("sld")).toHaveLength(1);
    expect(fn).toHaveBeenCalledTimes(2);
  });
});

describe("idiomas", () => {
  it("getLocalizedPrint trae el nombre impreso y la imagen en ese idioma", async () => {
    const fn = mockFetch(200, { ...normalEs, image_status: "lowres" });
    expect(await getLocalizedPrint("m11", "149", "es")).toEqual({
      printedName: "Relámpago",
      imageSmall: normalEs.image_uris.small,
      imageNormal: normalEs.image_uris.normal,
    });
    expect((fn.mock.calls[0] as unknown as [string])[0]).toBe("https://api.scryfall.com/cards/m11/149/es");
  });

  it("getLocalizedPrint ignora imágenes de relleno (placeholder) pero conserva el nombre", async () => {
    mockFetch(200, normalEs); // image_status: "placeholder" en el fixture real
    expect(await getLocalizedPrint("m11", "149", "es")).toEqual({
      printedName: "Relámpago",
      imageSmall: null,
      imageNormal: null,
    });
  });

  it("getLocalizedPrint devuelve null si Scryfall no tiene esa edición en ese idioma", async () => {
    mockFetch(404, notFound);
    expect(await getLocalizedPrint("m11", "149", "ko")).toBeNull();
  });
});

describe("texto y legalidad", () => {
  it("mapea el texto de reglas y las legalidades", () => {
    const c = mapScryfallCard(normal);
    expect(c.oracleText).toBe("Lightning Bolt deals 3 damage to any target.");
    expect(c.legalities.commander).toBe("legal");
  });

  it("une el texto de las dos caras", () => {
    const c = mapScryfallCard(dfc);
    expect(c.oracleText).toContain(dfc.card_faces[0].oracle_text);
    expect(c.oracleText).toContain(dfc.card_faces[1].oracle_text);
  });

  it("getCardsByIds pide en lotes de 75 por POST a /cards/collection", async () => {
    const ids = Array.from({ length: 80 }, (_, i) => `id-${i}`);
    const fn = vi.fn(async (_url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body)) as { identifiers: { id: string }[] };
      return new Response(
        JSON.stringify({ object: "list", data: body.identifiers.map((x) => ({ ...normal, id: x.id })), not_found: [] }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fn);
    const cards = await getCardsByIds(ids);
    expect(cards).toHaveLength(80);
    expect(fn).toHaveBeenCalledTimes(2);
    expect(fn.mock.calls[0][0]).toBe("https://api.scryfall.com/cards/collection");
    expect(fn.mock.calls[0][1].method).toBe("POST");
  });
});
