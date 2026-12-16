import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { cards, collectionEntries, users } from "@/db/schema";
import { addToCollection, listCollection, setForTrade } from "@/lib/collection";
import { addToDeck, createDeck } from "@/lib/decks";
import { updateProfile, type ProfileInput } from "@/lib/profile";
import {
  getPublicDeck,
  getPublicProfile,
  listPlayers,
  countPublicTrade,
  listPublicCollection,
  listPublicCollectionPage,
  listPublicDecks,
  publicSummary,
  resolvedAvatar,
  shareImage,
  showcaseCards,
} from "@/lib/public";
import type { CardData } from "@/lib/scryfall";
import { db, resetDb } from "../setup-db";

function card(over: Partial<CardData>): CardData {
  return {
    scryfallId: randomUUID(), oracleId: randomUUID(), name: "Carta", setCode: "m11", setName: "Magic 2011",
    collectorNumber: "1", rarity: "common", colors: [], colorIdentity: [], typeLine: "Instant", manaValue: 1,
    finishes: ["nonfoil"], imageSmall: "https://img/s.jpg", imageNormal: "https://img/n.jpg", priceUsd: "5.00",
    priceUsdFoil: null, releasedAt: null, oracleText: null, legalities: {}, ...over,
  };
}

const profile = (over: Partial<ProfileInput>): ProfileInput => ({
  handle: "", isPublic: false, formats: [], contactUrl: "", bio: "", showPrices: false, featuredDeckId: null, ...over,
});

describe("lectura pública", () => {
  let a: string;
  let b: string;
  let bolt: CardData;
  beforeEach(async () => {
    await resetDb();
    [{ id: a }] = await db.insert(users).values({ email: "a@secreto.com", passwordHash: "x", name: "Ana" }).returning();
    [{ id: b }] = await db.insert(users).values({ email: "b@secreto.com", passwordHash: "x" }).returning();
    await updateProfile(a, profile({ handle: "ana", isPublic: true, formats: ["commander"], bio: "Hola" }));
    await updateProfile(b, profile({ handle: "beto" }));
    bolt = card({ name: "Lightning Bolt", imageNormal: "https://img/bolt.jpg" });
    await addToCollection(a, bolt, { finish: "nonfoil", condition: "NM", quantity: 2 });
    await addToCollection(a, bolt, { finish: "nonfoil", condition: "LP", quantity: 1 });
    await addToCollection(a, card({ name: "Aether Vial", priceUsd: "1.00" }), { finish: "nonfoil", condition: "NM", quantity: 1 });
    const nmBolt = (await listCollection(a, {})).find((r) => r.name === "Lightning Bolt" && r.condition === "NM")!;
    await setForTrade(a, nmBolt.id, true);
  });

  it("pagina la colección pública y cuenta las de cambio sin traerlas", async () => {
    const p = (await getPublicProfile("ana"))!;
    const res = await listPublicCollectionPage(p, {}, 5);
    expect(res).toMatchObject({ page: 1, pages: 1, total: 2 });
    expect(res.rows).toEqual(await listPublicCollection(p, {}));
    expect(await countPublicTrade(p)).toBe((await listPublicCollection(p, { trade: true })).length);
  });

  it("solo encuentra perfiles públicos, sin importar mayúsculas", async () => {
    expect(await getPublicProfile("beto")).toBeNull();
    expect(await getPublicProfile("nadie")).toBeNull();
    expect(await getPublicProfile("ANA")).toMatchObject({ userId: a, handle: "ana", name: "Ana", formats: ["commander"] });
  });

  it("junta las copias que solo difieren en estado y cuenta las de cambio", async () => {
    const p = (await getPublicProfile("ana"))!;
    const rows = await listPublicCollection(p, {});
    expect(rows.map((r) => [r.name, r.quantity, r.forTradeQuantity])).toEqual([
      ["Aether Vial", 1, 0],
      ["Lightning Bolt", 3, 2],
    ]);
    expect((await listPublicCollection(p, { trade: true })).map((r) => r.name)).toEqual(["Lightning Bolt"]);
  });

  it("no expone email, estado ni precios ocultos", async () => {
    const p = (await getPublicProfile("ana"))!;
    const deck = await createDeck(a, "Mazo 1", "commander");
    const entries = await listCollection(a, {});
    await addToDeck(a, deck, entries[0].id, "commander", 1);
    const dump = JSON.stringify([
      p,
      await listPublicCollection(p, {}),
      await publicSummary(p),
      await listPublicDecks(p),
      await getPublicDeck(p, deck),
    ]);
    expect(dump).not.toContain("@");
    expect(dump).not.toMatch(/"(NM|LP)"/);
    expect(dump).not.toContain("5.00");
    expect((await publicSummary(p)).valueUsd).toBeNull();
    expect((await listPublicCollection(p, { sort: "price" })).map((r) => r.name)).toEqual(["Aether Vial", "Lightning Bolt"]);
  });

  it("con precios visibles ordena por precio y da el valor", async () => {
    await db.update(users).set({ showPrices: true }).where(eq(users.id, a));
    const p = (await getPublicProfile("ana"))!;
    const rows = await listPublicCollection(p, { sort: "price" });
    expect(rows.map((r) => [r.name, r.unitPriceUsd])).toEqual([
      ["Lightning Bolt", "5.00"],
      ["Aether Vial", "1.00"],
    ]);
    expect(Number((await publicSummary(p)).valueUsd)).toBe(16);
  });

  it("no muestra el mazo de otra persona", async () => {
    await updateProfile(b, profile({ handle: "beto", isPublic: true }));
    const other = await createDeck(b, "De Beto", "standard");
    const p = (await getPublicProfile("ana"))!;
    expect(await getPublicDeck(p, other)).toBeNull();
  });

  it("el directorio lista solo perfiles públicos y busca por nombre o apodo", async () => {
    expect((await listPlayers({})).players).toMatchObject([{ handle: "ana", name: "Ana", cards: 4 }]);
    expect(await listPlayers({ page: 7 })).toMatchObject({ page: 1, pages: 1, total: 1 });
    expect((await listPlayers({ q: "AN" })).players).toHaveLength(1);
    expect((await listPlayers({ q: "zzz" })).players).toEqual([]);
    await db.update(users).set({ isPublic: false }).where(eq(users.id, a));
    expect((await listPlayers({})).players).toEqual([]);
    expect(await getPublicProfile("ana")).toBeNull();
  });

  it("ordena el directorio por la actividad más reciente", async () => {
    await updateProfile(b, profile({ handle: "beto", isPublic: true }));
    await addToCollection(b, card({ name: "Opt" }), { finish: "nonfoil", condition: "NM", quantity: 1 });
    expect((await listPlayers({})).players.map((p) => p.handle)).toEqual(["beto", "ana"]);
    await db.update(collectionEntries).set({ updatedAt: new Date() }).where(eq(collectionEntries.userId, a));
    expect((await listPlayers({})).players.map((p) => p.handle)).toEqual(["ana", "beto"]);
  });

  it("la imagen para compartir es el comandante destacado o la última carta", async () => {
    const p0 = (await getPublicProfile("ana"))!;
    expect(await shareImage(p0)).not.toBeNull();
    const deck = await createDeck(a, "Mazo 1", "commander");
    const boltEntry = (await listCollection(a, {})).find((r) => r.name === "Lightning Bolt")!;
    await addToDeck(a, deck, boltEntry.id, "commander", 1);
    await updateProfile(a, profile({ handle: "ana", isPublic: true, featuredDeckId: deck }));
    const p = (await getPublicProfile("ana"))!;
    expect(p.featuredDeckId).toBe(deck);
    expect(await shareImage(p)).toBe("https://img/bolt.jpg");
    expect((await listPublicDecks(p))[0]).toMatchObject({ name: "Mazo 1", commander: 1, commanderImage: "https://img/bolt.jpg" });
  });

  it("las copias para cambio no cuentan las que están en mazos", async () => {
    const nmBolt = (await listCollection(a, {})).find((r) => r.name === "Lightning Bolt" && r.condition === "NM")!;
    const deck = await createDeck(a, "Mazo 1", "standard");
    await addToDeck(a, deck, nmBolt.id, "main", 1);
    const p = (await getPublicProfile("ana"))!;
    const row = (await listPublicCollection(p, {})).find((r) => r.name === "Lightning Bolt")!;
    expect([row.quantity, row.forTradeQuantity]).toEqual([3, 1]);
    await addToDeck(a, deck, nmBolt.id, "main", 1);
    expect(await listPublicCollection(p, { trade: true })).toEqual([]);
  });

  it("el mazo público junta las copias que solo difieren en estado", async () => {
    const entries = (await listCollection(a, {})).filter((r) => r.name === "Lightning Bolt");
    const deck = await createDeck(a, "Mazo 1", "standard");
    for (const e of entries) await addToDeck(a, deck, e.id, "main", 1);
    const p = (await getPublicProfile("ana"))!;
    expect((await getPublicDeck(p, deck))!.cards.map((c) => [c.name, c.quantity])).toEqual([["Lightning Bolt", 2]]);
  });

  it("apodos raros y páginas enormes no rompen nada", async () => {
    expect(await getPublicProfile("%")).toBeNull();
    expect(await getPublicProfile("a b c")).toBeNull();
    await expect(listPlayers({ page: 1e20 })).resolves.toMatchObject({ players: [] });
    await expect(listPlayers({ page: Number.POSITIVE_INFINITY })).resolves.toBeDefined();
  });

  it("el avatar es el propio o, si no hay, el arte del comandante destacado", async () => {
    expect((await getPublicProfile("ana"))!.avatarUrl).toBeNull();
    expect((await listPlayers({})).players[0].avatarUrl).toBeNull();
    const deck = await createDeck(a, "Mazo 1", "commander");
    const boltEntry = (await listCollection(a, {})).find((r) => r.name === "Lightning Bolt")!;
    await addToDeck(a, deck, boltEntry.id, "commander", 1);
    await updateProfile(a, profile({ handle: "ana", isPublic: true, featuredDeckId: deck }));
    await db.update(cards).set({ imageNormal: "https://cards.scryfall.io/normal/front/b/o/bolt.jpg" });
    const crop = "https://cards.scryfall.io/art_crop/front/b/o/bolt.jpg";
    expect((await getPublicProfile("ana"))!.avatarUrl).toBe(crop);
    expect((await listPlayers({})).players[0].avatarUrl).toBe(crop);
    await db.update(users).set({ avatarUrl: "https://cards.scryfall.io/art_crop/x.jpg" }).where(eq(users.id, a));
    expect((await getPublicProfile("ana"))!.avatarUrl).toBe("https://cards.scryfall.io/art_crop/x.jpg");
    expect((await listPlayers({})).players[0].avatarUrl).toBe("https://cards.scryfall.io/art_crop/x.jpg");
  });

  it("resolvedAvatar da el mismo respaldo aunque el perfil sea privado", async () => {
    await db.update(users).set({ isPublic: false }).where(eq(users.id, a));
    expect(await resolvedAvatar(a)).toBeNull();
    const deck = await createDeck(a, "Mazo 1", "commander");
    const boltEntry = (await listCollection(a, {})).find((r) => r.name === "Lightning Bolt")!;
    await addToDeck(a, deck, boltEntry.id, "commander", 1);
    await db.update(users).set({ featuredDeckId: deck }).where(eq(users.id, a));
    await db.update(cards).set({ imageNormal: "https://cards.scryfall.io/normal/front/b/o/bolt.jpg" });
    expect(await resolvedAvatar(a)).toBe("https://cards.scryfall.io/art_crop/front/b/o/bolt.jpg");
  });

  describe("showcaseCards", () => {
    it("solo usuarios públicos aportan cartas cuando existe alguno", async () => {
      await addToCollection(b, card({ name: "Secreta", priceUsd: "999.00" }), { finish: "nonfoil", condition: "NM", quantity: 1 });
      // Ana (pública) tiene 2 cartas distintas: con limit 2 no entra la carta cara de Beto (privado).
      const names = (await showcaseCards(2)).map((c) => c.name);
      expect(names.sort()).toEqual(["Aether Vial", "Lightning Bolt"]);
    });

    it("si los públicos no alcanzan, completa con otras cartas guardadas", async () => {
      await addToCollection(b, card({ name: "Secreta", priceUsd: "999.00" }), { finish: "nonfoil", condition: "NM", quantity: 1 });
      const names = (await showcaseCards(7)).map((c) => c.name);
      expect(names.slice(0, 2).sort()).toEqual(["Aether Vial", "Lightning Bolt"]);
      expect(names).toContain("Secreta");
    });

    it("sin públicos, cae a la tabla cards", async () => {
      await db.update(users).set({ isPublic: false });
      expect((await showcaseCards()).length).toBeGreaterThan(0);
    });

    it("nunca repite un oracle_id", async () => {
      await addToCollection(a, { ...bolt, scryfallId: randomUUID(), setCode: "lea" }, { finish: "nonfoil", condition: "NM", quantity: 1 });
      const ids = await showcaseCards();
      expect(ids.filter((c) => c.name === "Lightning Bolt")).toHaveLength(1);
    });

    it("respeta limit y no expone precios ni dueño", async () => {
      const rows = await showcaseCards(1);
      expect(rows).toHaveLength(1);
      expect(Object.keys(rows[0]).sort()).toEqual(["imageNormal", "name", "scryfallId"]);
    });
  });
});
