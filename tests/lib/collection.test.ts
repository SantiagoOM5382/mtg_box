import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { collectionEntries, users } from "@/db/schema";
import {
  addToCollection,
  changeQuantity,
  collectionSummary,
  listCollection,
  listCollectionPage,
  listUserSets,
  ownedBySet,
  removeEntry,
  setForTrade,
  setsSummary,
} from "@/lib/collection";
import type { CardData } from "@/lib/scryfall";
import { db, resetDb } from "../setup-db";

function card(over: Partial<CardData>): CardData {
  return {
    scryfallId: randomUUID(),
    oracleId: null,
    name: "Carta",
    setCode: "m11",
    setName: "Magic 2011",
    collectorNumber: "1",
    rarity: "common",
    colors: [],
    colorIdentity: [],
    typeLine: "Artifact",
    manaValue: 1,
    finishes: ["nonfoil", "foil"],
    imageSmall: null,
    imageNormal: null,
    priceUsd: null,
    priceUsdFoil: null,
    oracleText: null,
    legalities: {},
    releasedAt: "2010-07-16",
    ...over,
  };
}

async function newUser(email: string) {
  const [u] = await db.insert(users).values({ email, passwordHash: "x" }).returning();
  return u.id;
}

const nm = { finish: "nonfoil", condition: "NM" } as const;

describe("colección", () => {
  let a: string;
  let b: string;
  beforeEach(async () => {
    await resetDb();
    a = await newUser("a@a.com");
    b = await newUser("b@b.com");
  });

  it("suma la cantidad al agregar la misma combinación", async () => {
    const bolt = card({ name: "Lightning Bolt" });
    await addToCollection(a, bolt, { ...nm, quantity: 2 });
    const r = await addToCollection(a, bolt, { ...nm, quantity: 3 });
    expect(r.quantity).toBe(5);
    const rows = await db.select().from(collectionEntries);
    expect(rows).toHaveLength(1);
    expect(r.id).toBe(rows[0].id);

    await addToCollection(a, bolt, { finish: "foil", condition: "NM", quantity: 1 });
    expect(await db.select().from(collectionEntries)).toHaveLength(2);
  });

  it("agregar en paralelo no duplica filas", async () => {
    const bolt = card({ name: "Lightning Bolt" });
    await Promise.all([
      addToCollection(a, bolt, { ...nm, quantity: 1 }),
      addToCollection(a, bolt, { ...nm, quantity: 1 }),
    ]);
    const rows = await db.select().from(collectionEntries);
    expect(rows).toHaveLength(1);
    expect(rows[0].quantity).toBe(2);
  });

  it("rechaza cantidades no positivas", async () => {
    await expect(addToCollection(a, card({}), { ...nm, quantity: 0 })).rejects.toThrow();
  });

  it("cambia la cantidad y borra al llegar a 0", async () => {
    await addToCollection(a, card({}), { ...nm, quantity: 5 });
    const [entry] = await listCollection(a, {});
    expect(await changeQuantity(a, entry.id, 1)).toBe(6);
    expect(await changeQuantity(a, entry.id, -10)).toBe(0);
    expect(await db.select().from(collectionEntries)).toHaveLength(0);
  });

  it("un usuario no puede cambiar ni borrar entradas de otro", async () => {
    await addToCollection(a, card({}), { ...nm, quantity: 2 });
    const [entry] = await listCollection(a, {});
    expect(await changeQuantity(b, entry.id, 5)).toBe(0);
    expect(await changeQuantity(b, entry.id, -5)).toBe(0);
    await removeEntry(b, entry.id);
    const rows = await db.select().from(collectionEntries);
    expect(rows).toHaveLength(1);
    expect(rows[0].quantity).toBe(2);
    expect(await listCollection(b, {})).toHaveLength(0);
  });

  it("removeEntry borra la entrada propia", async () => {
    await addToCollection(a, card({}), { ...nm, quantity: 2 });
    const [entry] = await listCollection(a, {});
    await removeEntry(a, entry.id);
    expect(await listCollection(a, {})).toHaveLength(0);
  });

  it("marca para cambio solo entradas propias y filtra por ellas", async () => {
    await addToCollection(a, card({ name: "Lightning Bolt" }), { ...nm, quantity: 1 });
    await addToCollection(a, card({ name: "Opt" }), { ...nm, quantity: 1 });
    const bolt = (await listCollection(a, {})).find((r) => r.name === "Lightning Bolt")!;
    expect(bolt.forTrade).toBe(false);
    await setForTrade(b, bolt.id, true);
    expect(await listCollection(a, { trade: true })).toEqual([]);
    await setForTrade(a, bolt.id, true);
    expect((await listCollection(a, { trade: true })).map((r) => r.name)).toEqual(["Lightning Bolt"]);
  });

  describe("filtros", () => {
    beforeEach(async () => {
      const add = (c: Partial<CardData>) => addToCollection(a, card(c), { ...nm, quantity: 1 });
      await add({ name: "Lightning Bolt", colors: ["R"], typeLine: "Instant", rarity: "common" });
      await add({ name: "Counterspell", colors: ["U"], typeLine: "Instant", setCode: "isd", setName: "Innistrad", rarity: "uncommon" });
      await add({ name: "Izzet Charm", colors: ["U", "R"], typeLine: "Instant", rarity: "uncommon" });
      await add({ name: "Sol Ring", colors: [], typeLine: "Artifact", rarity: "rare" });
      await add({ name: "Llanowar Elves", colors: ["G"], typeLine: "Creature — Elf Druid" });
    });
    const names = async (f: Parameters<typeof listCollection>[1]) =>
      (await listCollection(a, f)).map((r) => r.name).sort();

    it("color U incluye monocolor y multicolor con azul", async () => {
      expect(await names({ colors: ["U"] })).toEqual(["Counterspell", "Izzet Charm"]);
    });
    it("varios colores exigen todos", async () => {
      expect(await names({ colors: ["U", "R"] })).toEqual(["Izzet Charm"]);
    });
    it("C solo incoloras", async () => {
      expect(await names({ colors: ["C"] })).toEqual(["Sol Ring"]);
    });
    it("M solo multicolor", async () => {
      expect(await names({ colors: ["M"] })).toEqual(["Izzet Charm"]);
    });
    it("busca por nombre sin importar mayúsculas", async () => {
      expect(await names({ q: "BOLT" })).toEqual(["Lightning Bolt"]);
    });
    it("filtra por expansión, rareza y tipo", async () => {
      expect(await names({ set: "isd" })).toEqual(["Counterspell"]);
      expect(await names({ rarity: "uncommon" })).toEqual(["Counterspell", "Izzet Charm"]);
      expect(await names({ type: "creature" })).toEqual(["Llanowar Elves"]);
    });
    it("lista las expansiones del usuario", async () => {
      expect(await listUserSets(a)).toEqual([
        { code: "isd", name: "Innistrad" },
        { code: "m11", name: "Magic 2011" },
      ]);
      expect(await listUserSets(b)).toEqual([]);
    });
  });

  it("calcula el resumen con precio foil para foil y null como 0", async () => {
    await addToCollection(a, card({ priceUsd: "1.50", priceUsdFoil: "10.00" }), { ...nm, quantity: 2 });
    const id = randomUUID();
    await addToCollection(a, card({ scryfallId: id, priceUsd: "1.50", priceUsdFoil: "10.00" }), {
      finish: "foil",
      condition: "NM",
      quantity: 1,
    });
    await addToCollection(b, card({ priceUsd: null }), { ...nm, quantity: 4 });
    expect(await collectionSummary(a)).toEqual({ total: 3, distinct: 2, valueUsd: 13 });
    expect(await collectionSummary(b)).toEqual({ total: 4, distinct: 1, valueUsd: 0 });
  });

  describe("por expansión", () => {
    const oracle = randomUUID();
    beforeEach(async () => {
      // Dos versiones de la misma carta en FIN (normal y foil de otro número) y una en otra expansión
      await addToCollection(a, card({ oracleId: oracle, name: "Sephiroth", setCode: "fin", setName: "Final Fantasy", collectorNumber: "505" }), { ...nm, quantity: 1 });
      await addToCollection(a, card({ oracleId: oracle, name: "Sephiroth", setCode: "fin", setName: "Final Fantasy", collectorNumber: "553" }), { finish: "foil", condition: "NM", quantity: 2 });
      await addToCollection(a, card({ oracleId: oracle, name: "Sephiroth", setCode: "pmei", setName: "Promos", collectorNumber: "14" }), { ...nm, quantity: 5 });
      await addToCollection(a, card({ name: "Cloud", setCode: "fin", setName: "Final Fantasy", collectorNumber: "1" }), { ...nm, quantity: 1 });
      await addToCollection(b, card({ oracleId: oracle, name: "Sephiroth", setCode: "fin", setName: "Final Fantasy", collectorNumber: "505" }), { ...nm, quantity: 9 });
    });

    it("ownedBySet suma todas las versiones de la carta dentro de la expansión, solo del usuario", async () => {
      const owned = await ownedBySet(a, "fin");
      expect(owned.get(oracle)).toBe(3);
      expect(owned.size).toBe(2);
    });

    it("setsSummary cuenta cartas distintas por expansión", async () => {
      expect(await setsSummary(a)).toEqual([
        { code: "fin", name: "Final Fantasy", distinct: 2, total: 4 },
        { code: "pmei", name: "Promos", distinct: 1, total: 5 },
      ]);
    });
  });

  describe("idiomas", () => {
    it("guarda cada idioma aparte, con su imagen y nombre impreso, y usa el precio en inglés", async () => {
      const bolt = card({ name: "Lightning Bolt", priceUsd: "2.00", imageSmall: "en-small.jpg", imageNormal: "en.jpg" });
      await addToCollection(a, bolt, { ...nm, quantity: 1 });
      await addToCollection(a, bolt, {
        ...nm,
        quantity: 2,
        language: "es",
        local: { printedName: "Relámpago", imageSmall: "es-small.jpg", imageNormal: "es.jpg" },
      });
      const rows = await listCollection(a, {});
      expect(rows).toHaveLength(2);
      const es = rows.find((r) => r.language === "es")!;
      expect(es).toMatchObject({ printedName: "Relámpago", imageSmall: "es-small.jpg", imageNormal: "es.jpg", unitPriceUsd: "2.00" });
      const en = rows.find((r) => r.language === "en")!;
      expect(en).toMatchObject({ printedName: null, imageNormal: "en.jpg" });
      expect((await collectionSummary(a)).valueUsd).toBe(6);
    });

    it("busca también por el nombre impreso", async () => {
      await addToCollection(a, card({ name: "Lightning Bolt" }), {
        ...nm,
        quantity: 1,
        language: "es",
        local: { printedName: "Relámpago", imageSmall: null, imageNormal: null },
      });
      expect((await listCollection(a, { q: "relámp" })).map((r) => r.name)).toEqual(["Lightning Bolt"]);
    });
  });
});

describe("listCollectionPage", () => {
  it("trae la página pedida con el total y lleva una página fuera de rango a la última", async () => {
    await resetDb();
    const [{ id: u }] = await db.insert(users).values({ email: "pag@x.com", passwordHash: "x" }).returning();
    await addToCollection(u, card({ name: "Uno" }), { finish: "nonfoil", condition: "NM", quantity: 1 });
    await addToCollection(u, card({ name: "Dos" }), { finish: "nonfoil", condition: "NM", quantity: 1 });
    const res = await listCollectionPage(u, {}, 9);
    expect(res).toMatchObject({ page: 1, pages: 1, total: 2 });
    expect(res.rows.map((r) => r.name)).toEqual(["Dos", "Uno"]);
    expect(await listCollectionPage(u, { q: "nada" }, 1)).toMatchObject({ rows: [], total: 0, page: 1, pages: 1 });
  });
});
