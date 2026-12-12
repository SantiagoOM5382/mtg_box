import { and, asc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { cards, collectionEntries, deckCards, decks, type DeckFormat, type DeckZone } from "@/db/schema";
import { artCrop } from "./contact";

export type DeckResult = { ok: true } | { ok: false; error: "NOT_FOUND" } | { ok: false; error: "NO_COPIES"; free: number };

export async function createDeck(userId: string, name: string, format: DeckFormat): Promise<string> {
  const [d] = await db.insert(decks).values({ userId, name: name.trim(), format }).returning({ id: decks.id });
  return d.id;
}

const ownDeck = (userId: string, deckId: string) => and(eq(decks.id, deckId), eq(decks.userId, userId));

export async function renameDeck(userId: string, deckId: string, name: string): Promise<void> {
  await db.update(decks).set({ name: name.trim() }).where(ownDeck(userId, deckId));
}

export async function deleteDeck(userId: string, deckId: string): Promise<void> {
  await db.delete(decks).where(ownDeck(userId, deckId));
}

function identityOf(letters: string | null | undefined): string[] {
  return ["W", "U", "B", "R", "G"].filter((c) => letters?.includes(c));
}

export async function listDecks(userId: string) {
  const rows = await db
    .select({ id: decks.id, name: decks.name, format: decks.format })
    .from(decks)
    .where(eq(decks.userId, userId))
    .orderBy(asc(decks.createdAt), asc(decks.name));
  if (!rows.length) return [];
  const counts = await db
    .select({
      deckId: deckCards.deckId,
      zone: deckCards.zone,
      qty: sql<string>`sum(${deckCards.quantity})`,
      image: sql<string | null>`min(coalesce(${collectionEntries.localImageNormal}, ${cards.imageNormal}))`,
      colors: sql<string | null>`string_agg(array_to_string(${cards.colorIdentity}, ''), '')`,
    })
    .from(deckCards)
    .innerJoin(collectionEntries, eq(collectionEntries.id, deckCards.entryId))
    .innerJoin(cards, eq(cards.scryfallId, collectionEntries.cardId))
    .where(inArray(deckCards.deckId, rows.map((r) => r.id)))
    .groupBy(deckCards.deckId, deckCards.zone);
  return rows.map((r) => {
    const zone = (z: DeckZone) => counts.find((c) => c.deckId === r.id && c.zone === z);
    return {
      ...r,
      commander: Number(zone("commander")?.qty ?? 0),
      main: Number(zone("main")?.qty ?? 0),
      side: Number(zone("side")?.qty ?? 0),
      commanderImage: zone("commander")?.image ?? null,
      /** Arte recortado para la portada: el del comandante o, si no hay, el de una carta del mazo. */
      coverArt: (() => {
        const img = zone("commander")?.image ?? zone("main")?.image ?? zone("side")?.image;
        return img ? artCrop(img) : null;
      })(),
      /** Identidad de color: la del comandante si lo hay; si no, la de todas sus cartas (WUBRG). */
      colors: identityOf(zone("commander")?.colors ?? counts.filter((c) => c.deckId === r.id).map((c) => c.colors).join("")),
    };
  });
}

export async function getDeck(userId: string, deckId: string) {
  const [deck] = await db
    .select({ id: decks.id, name: decks.name, format: decks.format })
    .from(decks)
    .where(ownDeck(userId, deckId));
  if (!deck) return null;
  const rows = await db
    .select({
      entryId: deckCards.entryId,
      zone: deckCards.zone,
      quantity: deckCards.quantity,
      owned: collectionEntries.quantity,
      finish: collectionEntries.finish,
      language: collectionEntries.language,
      printedName: collectionEntries.printedName,
      scryfallId: cards.scryfallId,
      oracleId: cards.oracleId,
      name: cards.name,
      typeLine: cards.typeLine,
      manaValue: cards.manaValue,
      colorIdentity: cards.colorIdentity,
      legalities: cards.legalities,
      setCode: cards.setCode,
      collectorNumber: cards.collectorNumber,
      imageSmall: sql<string | null>`coalesce(${collectionEntries.localImageSmall}, ${cards.imageSmall})`,
      imageNormal: sql<string | null>`coalesce(${collectionEntries.localImageNormal}, ${cards.imageNormal})`,
    })
    .from(deckCards)
    .innerJoin(collectionEntries, eq(collectionEntries.id, deckCards.entryId))
    .innerJoin(cards, eq(cards.scryfallId, collectionEntries.cardId))
    .where(eq(deckCards.deckId, deckId))
    .orderBy(asc(cards.manaValue), asc(cards.name));
  return { ...deck, cards: rows };
}

export type DeckCardRow = NonNullable<Awaited<ReturnType<typeof getDeck>>>["cards"][number];

/**
 * Pone `qty` copias de una entrada de la colección en una zona del mazo, sin superar las copias que tengo
 * (sumando todos los mazos). La fila de la entrada se bloquea para que dos pedidos a la vez no se pasen.
 */
export async function addToDeck(
  userId: string,
  deckId: string,
  entryId: string,
  zone: DeckZone,
  qty: number,
): Promise<DeckResult> {
  return db.transaction(async (tx) => {
    const [deck] = await tx.select({ id: decks.id }).from(decks).where(ownDeck(userId, deckId));
    if (!deck) return { ok: false, error: "NOT_FOUND" } as const;
    const [entry] = await tx
      .select({ quantity: collectionEntries.quantity })
      .from(collectionEntries)
      .where(and(eq(collectionEntries.id, entryId), eq(collectionEntries.userId, userId)))
      .for("update");
    if (!entry) return { ok: false, error: "NOT_FOUND" } as const;
    const [{ used }] = await tx
      .select({ used: sql<string>`coalesce(sum(${deckCards.quantity}), 0)` })
      .from(deckCards)
      .where(eq(deckCards.entryId, entryId));
    const free = entry.quantity - Number(used);
    if (qty > free) return { ok: false, error: "NO_COPIES", free } as const;
    await tx
      .insert(deckCards)
      .values({ deckId, entryId, zone, quantity: qty })
      .onConflictDoUpdate({
        target: [deckCards.deckId, deckCards.entryId, deckCards.zone],
        set: { quantity: sql`${deckCards.quantity} + excluded.quantity` },
      });
    return { ok: true } as const;
  });
}

/** Suma o resta copias de una carta del mazo. En 0 la quita. */
export async function changeDeckCard(
  userId: string,
  deckId: string,
  entryId: string,
  zone: DeckZone,
  delta: number,
): Promise<{ ok: true; quantity: number } | Exclude<DeckResult, { ok: true }>> {
  const where = and(eq(deckCards.deckId, deckId), eq(deckCards.entryId, entryId), eq(deckCards.zone, zone));
  if (delta > 0) {
    const r = await addToDeck(userId, deckId, entryId, zone, delta);
    if (!r.ok) return r;
    const [row] = await db.select({ quantity: deckCards.quantity }).from(deckCards).where(where);
    return { ok: true, quantity: row.quantity };
  }
  return db.transaction(async (tx) => {
    const [deck] = await tx.select({ id: decks.id }).from(decks).where(ownDeck(userId, deckId));
    if (!deck) return { ok: false, error: "NOT_FOUND" } as const;
    const [row] = await tx.select({ quantity: deckCards.quantity }).from(deckCards).where(where).for("update");
    if (!row) return { ok: true, quantity: 0 } as const;
    const next = row.quantity + delta;
    if (next <= 0) {
      await tx.delete(deckCards).where(where);
      return { ok: true, quantity: 0 } as const;
    }
    await tx.update(deckCards).set({ quantity: next }).where(where);
    return { ok: true, quantity: next } as const;
  });
}

/** Por cada entrada de mi colección: cuántas copias están en mazos y en cuáles. */
export async function allocationsByEntry(
  userId: string,
): Promise<Map<string, { total: number; decks: { id: string; name: string; quantity: number }[] }>> {
  const rows = await db
    .select({
      entryId: deckCards.entryId,
      deckId: decks.id,
      name: decks.name,
      qty: sql<string>`sum(${deckCards.quantity})`,
    })
    .from(deckCards)
    .innerJoin(decks, eq(decks.id, deckCards.deckId))
    .where(eq(decks.userId, userId))
    .groupBy(deckCards.entryId, decks.id, decks.name, decks.createdAt)
    .orderBy(asc(decks.createdAt), asc(decks.name));
  const map = new Map<string, { total: number; decks: { id: string; name: string; quantity: number }[] }>();
  for (const r of rows) {
    const e = map.get(r.entryId) ?? { total: 0, decks: [] };
    e.total += Number(r.qty);
    e.decks.push({ id: r.deckId, name: r.name, quantity: Number(r.qty) });
    map.set(r.entryId, e);
  }
  return map;
}

/** Busca en mi colección (por nombre o nombre impreso) y dice cuántas copias libres quedan de cada entrada. */
export async function searchAvailable(userId: string, q: string, limit = 40) {
  const used = db
    .select({ entryId: deckCards.entryId, used: sql<number>`sum(${deckCards.quantity})`.as("used") })
    .from(deckCards)
    .groupBy(deckCards.entryId)
    .as("used");
  const term = q.trim();
  const like = `%${term.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
  const rows = await db
    .select({
      entryId: collectionEntries.id,
      quantity: collectionEntries.quantity,
      used: sql<string>`coalesce(${used.used}, 0)`,
      finish: collectionEntries.finish,
      language: collectionEntries.language,
      printedName: collectionEntries.printedName,
      name: cards.name,
      typeLine: cards.typeLine,
      setCode: cards.setCode,
      collectorNumber: cards.collectorNumber,
      imageSmall: sql<string | null>`coalesce(${collectionEntries.localImageSmall}, ${cards.imageSmall})`,
    })
    .from(collectionEntries)
    .innerJoin(cards, eq(cards.scryfallId, collectionEntries.cardId))
    .leftJoin(used, eq(used.entryId, collectionEntries.id))
    .where(
      and(
        eq(collectionEntries.userId, userId),
        term ? or(ilike(cards.name, like), ilike(collectionEntries.printedName, like)) : undefined,
      ),
    )
    .orderBy(asc(cards.name), asc(cards.setCode))
    .limit(limit);
  return rows.map(({ used: u, ...r }) => ({ ...r, free: r.quantity - Number(u) }));
}

/** Pasa todas las copias de una carta del mazo de una zona a otra (p. ej. del principal a comandante). */
export async function moveDeckCard(
  userId: string,
  deckId: string,
  entryId: string,
  from: DeckZone,
  to: DeckZone,
): Promise<{ ok: true } | { ok: false; error: "NOT_FOUND" }> {
  if (from === to) return { ok: true };
  return db.transaction(async (tx) => {
    const [deck] = await tx.select({ id: decks.id }).from(decks).where(ownDeck(userId, deckId));
    if (!deck) return { ok: false, error: "NOT_FOUND" } as const;
    const [row] = await tx
      .delete(deckCards)
      .where(and(eq(deckCards.deckId, deckId), eq(deckCards.entryId, entryId), eq(deckCards.zone, from)))
      .returning({ quantity: deckCards.quantity });
    if (!row) return { ok: false, error: "NOT_FOUND" } as const;
    await tx
      .insert(deckCards)
      .values({ deckId, entryId, zone: to, quantity: row.quantity })
      .onConflictDoUpdate({
        target: [deckCards.deckId, deckCards.entryId, deckCards.zone],
        set: { quantity: sql`${deckCards.quantity} + excluded.quantity` },
      });
    return { ok: true } as const;
  });
}
