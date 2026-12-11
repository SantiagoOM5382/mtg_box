import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { users } from "@/db/schema";
import { addToCollection, changeQuantity, InDecksError, listCollection, removeEntry } from "@/lib/collection";
import {
  addToDeck,
  allocationsByEntry,
  changeDeckCard,
  createDeck,
  deleteDeck,
  getDeck,
  listDecks,
  moveDeckCard,
  renameDeck,
  searchAvailable,
} from "@/lib/decks";
import type { CardData } from "@/lib/scryfall";
import { db, resetDb } from "../setup-db";

function card(over: Partial<CardData>): CardData {
  return {
    scryfallId: randomUUID(),
    oracleId: randomUUID(),
    name: "Carta",
    setCode: "m11",
    setName: "Magic 2011",
    collectorNumber: "1",
    rarity: "common",
    colors: [],
    colorIdentity: [],
    typeLine: "Instant",
    manaValue: 1,
    finishes: ["nonfoil"],
    imageSmall: null,
    imageNormal: null,
    priceUsd: null,
    priceUsdFoil: null,
    releasedAt: null,
    oracleText: null,
    legalities: {},
    ...over,
  };
}

async function newUser(email: string) {
  const [u] = await db.insert(users).values({ email, passwordHash: "x" }).returning();
  return u.id;
}

const nm = { finish: "nonfoil", condition: "NM" } as const;

describe("mazos", () => {
  let a: string;
  let b: string;
  let boltEntry: string;
  beforeEach(async () => {
    await resetDb();
    a = await newUser("a@a.com");
    b = await newUser("b@b.com");
    await addToCollection(a, card({ name: "Lightning Bolt", colorIdentity: ["R"] }), { ...nm, quantity: 4 });
    [{ id: boltEntry }] = await listCollection(a, {});
  });

  it("crea, lista, renombra y borra mazos solo del dueño", async () => {
    const id = await createDeck(a, "Mazo 1", "standard");
    expect(await listDecks(a)).toMatchObject([{ id, name: "Mazo 1", format: "standard", main: 0 }]);
    expect(await listDecks(b)).toEqual([]);
    await renameDeck(b, id, "Robado");
    await renameDeck(a, id, "Mono rojo");
    expect((await getDeck(a, id))!.name).toBe("Mono rojo");
    expect(await getDeck(b, id)).toBeNull();
    await deleteDeck(b, id);
    expect(await listDecks(a)).toHaveLength(1);
    await deleteDeck(a, id);
    expect(await listDecks(a)).toHaveLength(0);
  });

  it("no deja usar más copias de las que tengo sumando todos los mazos", async () => {
    const m1 = await createDeck(a, "Mazo 1", "standard");
    const m2 = await createDeck(a, "Mazo 2", "standard");
    expect(await addToDeck(a, m1, boltEntry, "main", 3)).toEqual({ ok: true });
    expect(await addToDeck(a, m2, boltEntry, "main", 2)).toEqual({ ok: false, error: "NO_COPIES", free: 1 });
    expect(await addToDeck(a, m2, boltEntry, "side", 1)).toEqual({ ok: true });
    expect(await addToDeck(a, m1, boltEntry, "main", 1)).toEqual({ ok: false, error: "NO_COPIES", free: 0 });

    const alloc = (await allocationsByEntry(a)).get(boltEntry)!;
    expect(alloc.total).toBe(4);
    expect(alloc.decks).toEqual([
      { id: m1, name: "Mazo 1", quantity: 3 },
      { id: m2, name: "Mazo 2", quantity: 1 },
    ]);
  });

  it("agregar en paralelo no supera las copias", async () => {
    const m1 = await createDeck(a, "Mazo 1", "standard");
    const results = await Promise.all(Array.from({ length: 6 }, () => addToDeck(a, m1, boltEntry, "main", 1)));
    expect(results.filter((r) => r.ok)).toHaveLength(4);
    expect((await allocationsByEntry(a)).get(boltEntry)!.total).toBe(4);
  });

  it("no deja usar cartas ni mazos de otro usuario", async () => {
    const mb = await createDeck(b, "De B", "standard");
    const ma = await createDeck(a, "De A", "standard");
    expect(await addToDeck(b, mb, boltEntry, "main", 1)).toEqual({ ok: false, error: "NOT_FOUND" });
    expect(await addToDeck(a, mb, boltEntry, "main", 1)).toEqual({ ok: false, error: "NOT_FOUND" });
    expect(await addToDeck(b, ma, boltEntry, "main", 1)).toEqual({ ok: false, error: "NOT_FOUND" });
  });

  it("cambiar cantidad en el mazo respeta las copias y borra al llegar a 0", async () => {
    const m1 = await createDeck(a, "Mazo 1", "standard");
    await addToDeck(a, m1, boltEntry, "main", 3);
    expect(await changeDeckCard(a, m1, boltEntry, "main", 1)).toEqual({ ok: true, quantity: 4 });
    expect(await changeDeckCard(a, m1, boltEntry, "main", 1)).toEqual({ ok: false, error: "NO_COPIES", free: 0 });
    expect(await changeDeckCard(a, m1, boltEntry, "main", -4)).toEqual({ ok: true, quantity: 0 });
    expect((await getDeck(a, m1))!.cards).toHaveLength(0);
  });

  it("getDeck trae las cartas con sus datos", async () => {
    const m1 = await createDeck(a, "Mazo 1", "commander");
    await addToDeck(a, m1, boltEntry, "main", 1);
    const d = (await getDeck(a, m1))!;
    expect(d.format).toBe("commander");
    expect(d.cards[0]).toMatchObject({ entryId: boltEntry, zone: "main", quantity: 1, name: "Lightning Bolt", colorIdentity: ["R"] });
  });

  it("en la colección no se puede restar por debajo de lo que está en mazos", async () => {
    const m1 = await createDeck(a, "Mazo 1", "standard");
    await addToDeck(a, m1, boltEntry, "main", 3);
    expect(await changeQuantity(a, boltEntry, -1)).toBe(3);
    await expect(changeQuantity(a, boltEntry, -1)).rejects.toBeInstanceOf(InDecksError);
    expect((await listCollection(a, {}))[0].quantity).toBe(3);
  });

  it("quitar la entrada de la colección la saca de los mazos", async () => {
    const m1 = await createDeck(a, "Mazo 1", "standard");
    await addToDeck(a, m1, boltEntry, "main", 2);
    await removeEntry(a, boltEntry);
    expect((await getDeck(a, m1))!.cards).toHaveLength(0);
  });

  it("searchAvailable busca en mi colección y dice cuántas copias libres hay", async () => {
    await addToCollection(a, card({ name: "Counterspell" }), { ...nm, quantity: 2 });
    const m1 = await createDeck(a, "Mazo 1", "standard");
    await addToDeck(a, m1, boltEntry, "main", 4);
    const r = await searchAvailable(a, "bolt");
    expect(r).toMatchObject([{ entryId: boltEntry, name: "Lightning Bolt", quantity: 4, free: 0 }]);
    expect(await searchAvailable(b, "bolt")).toEqual([]);
    expect((await searchAvailable(a, "")).map((x) => x.name)).toEqual(["Counterspell", "Lightning Bolt"]);
  });

  it("moveDeckCard pasa las copias de una zona a otra y las junta si ya había", async () => {
    const m1 = await createDeck(a, "Mazo 1", "standard");
    await addToDeck(a, m1, boltEntry, "main", 3);
    await addToDeck(a, m1, boltEntry, "side", 1);
    expect(await moveDeckCard(b, m1, boltEntry, "main", "side")).toEqual({ ok: false, error: "NOT_FOUND" });
    expect(await moveDeckCard(a, m1, boltEntry, "main", "side")).toEqual({ ok: true });
    expect((await getDeck(a, m1))!.cards).toMatchObject([{ zone: "side", quantity: 4 }]);
    expect(await moveDeckCard(a, m1, boltEntry, "main", "side")).toEqual({ ok: false, error: "NOT_FOUND" });
  });
});
