import { and, asc, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { cards, collectionEntries, deckCards, type Condition, type Finish } from "@/db/schema";
import type { CollectionFilters } from "./filters";
import { PAGE_SIZE, pageCount } from "./pagination";
import type { CardData, LocalizedPrint } from "./scryfall";

export type AddOptions = {
  finish: Finish;
  condition: Condition;
  language?: string;
  quantity: number;
  /** Nombre e imagen de la edición en ese idioma, si existen. */
  local?: LocalizedPrint | null;
};

export async function upsertCard(card: CardData) {
  await db
    .insert(cards)
    .values(card)
    .onConflictDoUpdate({ target: cards.scryfallId, set: { ...card, updatedAt: new Date() } });
}

export async function addToCollection(
  userId: string,
  card: CardData,
  opts: AddOptions,
): Promise<{ id: string; quantity: number }> {
  if (!Number.isInteger(opts.quantity) || opts.quantity < 1) {
    throw new Error("La cantidad debe ser un entero mayor que 0");
  }
  await upsertCard(card);
  const [row] = await db
    .insert(collectionEntries)
    .values({
      userId,
      cardId: card.scryfallId,
      finish: opts.finish,
      condition: opts.condition,
      language: opts.language ?? "en",
      quantity: opts.quantity,
      printedName: opts.local?.printedName ?? null,
      localImageSmall: opts.local?.imageSmall ?? null,
      localImageNormal: opts.local?.imageNormal ?? null,
    })
    .onConflictDoUpdate({
      target: [
        collectionEntries.userId,
        collectionEntries.cardId,
        collectionEntries.finish,
        collectionEntries.condition,
        collectionEntries.language,
      ],
      set: {
        quantity: sql`${collectionEntries.quantity} + excluded.quantity`,
        printedName: sql`coalesce(excluded.printed_name, ${collectionEntries.printedName})`,
        localImageSmall: sql`coalesce(excluded.local_image_small, ${collectionEntries.localImageSmall})`,
        localImageNormal: sql`coalesce(excluded.local_image_normal, ${collectionEntries.localImageNormal})`,
        updatedAt: new Date(),
      },
    })
    .returning({ id: collectionEntries.id, quantity: collectionEntries.quantity });
  return row;
}

/** Se intentó dejar menos copias de las que están puestas en mazos. */
export class InDecksError extends Error {
  constructor(public inDecks: number) {
    super(`${inDecks} copias están en mazos`);
    this.name = "InDecksError";
  }
}

/** Suma `delta` a la entrada del usuario. Si queda en 0 o menos, la borra. Devuelve la nueva cantidad. */
export async function changeQuantity(userId: string, entryId: string, delta: number): Promise<number> {
  return db.transaction(async (tx) => {
    const own = and(eq(collectionEntries.id, entryId), eq(collectionEntries.userId, userId));
    const [current] = await tx
      .select({ quantity: collectionEntries.quantity })
      .from(collectionEntries)
      .where(own)
      .for("update");
    if (!current) return 0;
    const next = current.quantity + delta;
    if (delta < 0) {
      const [{ used }] = await tx
        .select({ used: sql<string>`coalesce(sum(${deckCards.quantity}), 0)` })
        .from(deckCards)
        .where(eq(deckCards.entryId, entryId));
      if (Number(used) > 0 && next < Number(used)) throw new InDecksError(Number(used));
    }
    if (next <= 0) {
      await tx.delete(collectionEntries).where(own);
      return 0;
    }
    await tx.update(collectionEntries).set({ quantity: next, updatedAt: new Date() }).where(own);
    return next;
  });
}

/** Marca o desmarca una entrada propia como "La cambio / la vendo". */
export async function setForTrade(userId: string, entryId: string, value: boolean): Promise<void> {
  await db
    .update(collectionEntries)
    .set({ forTrade: value })
    .where(and(eq(collectionEntries.id, entryId), eq(collectionEntries.userId, userId)));
}

export async function removeEntry(userId: string, entryId: string): Promise<void> {
  await db
    .delete(collectionEntries)
    .where(and(eq(collectionEntries.id, entryId), eq(collectionEntries.userId, userId)));
}

/** Precio unitario según el acabado (foil/etched usan el precio foil). */
export const unitPrice = sql<string | null>`case when ${collectionEntries.finish} = 'nonfoil' then ${cards.priceUsd} else ${cards.priceUsdFoil} end`;

export function filterConditions(userId: string, f: CollectionFilters): SQL[] {
  const where: SQL[] = [eq(collectionEntries.userId, userId)];
  if (f.q) {
    const like = `%${escapeLike(f.q)}%`;
    where.push(or(ilike(cards.name, like), ilike(collectionEntries.printedName, like))!);
  }
  if (f.set) where.push(eq(cards.setCode, f.set));
  if (f.trade) where.push(eq(collectionEntries.forTrade, true));
  if (f.rarity) where.push(eq(cards.rarity, f.rarity));
  if (f.type) where.push(ilike(cards.typeLine, `%${escapeLike(f.type)}%`));
  const colors = f.colors ?? [];
  const wubrg = colors.filter((c) => "WUBRG".includes(c));
  if (wubrg.length) {
    where.push(sql`${cards.colors} @> ARRAY[${sql.join(wubrg.map((c) => sql`${c}`), sql`, `)}]::text[]`);
  }
  if (colors.includes("C")) where.push(sql`cardinality(${cards.colors}) = 0`);
  if (colors.includes("M")) where.push(sql`cardinality(${cards.colors}) > 1`);
  return where;
}

function escapeLike(s: string) {
  return s.replace(/[\\%_]/g, (m) => `\\${m}`);
}

const collectionOrder = (f: CollectionFilters) =>
  ({
    name: [asc(cards.name), asc(cards.setCode)],
    set: [asc(cards.setName), asc(cards.collectorNumber)],
    qty: [desc(collectionEntries.quantity), asc(cards.name)],
    price: [sql`${unitPrice}::numeric desc nulls last`, asc(cards.name)],
  })[f.sort ?? "name"];

const collectionColumns = {
  id: collectionEntries.id,
  quantity: collectionEntries.quantity,
  finish: collectionEntries.finish,
  condition: collectionEntries.condition,
  language: collectionEntries.language,
  forTrade: collectionEntries.forTrade,
  scryfallId: cards.scryfallId,
  oracleId: cards.oracleId,
  name: cards.name,
  setCode: cards.setCode,
  setName: cards.setName,
  collectorNumber: cards.collectorNumber,
  rarity: cards.rarity,
  colors: cards.colors,
  typeLine: cards.typeLine,
  printedName: collectionEntries.printedName,
  imageSmall: sql<string | null>`coalesce(${collectionEntries.localImageSmall}, ${cards.imageSmall})`,
  imageNormal: sql<string | null>`coalesce(${collectionEntries.localImageNormal}, ${cards.imageNormal})`,
  unitPriceUsd: unitPrice,
};

export async function listCollection(userId: string, f: CollectionFilters) {
  return db
    .select(collectionColumns)
    .from(collectionEntries)
    .innerJoin(cards, eq(cards.scryfallId, collectionEntries.cardId))
    .where(and(...filterConditions(userId, f)))
    .orderBy(...collectionOrder(f));
}

/** Una página de la colección con el total que pasa los filtros; una página de más cae en la última. */
export async function listCollectionPage(userId: string, f: CollectionFilters, page: number) {
  const fetchPage = (n: number) =>
    db
      .select({ ...collectionColumns, total: sql<number>`count(*) over()`.mapWith(Number) })
      .from(collectionEntries)
      .innerJoin(cards, eq(cards.scryfallId, collectionEntries.cardId))
      .where(and(...filterConditions(userId, f)))
      .orderBy(...collectionOrder(f))
      .limit(PAGE_SIZE)
      .offset((n - 1) * PAGE_SIZE);
  return paged(page, fetchPage, () =>
    db
      .select({ n: sql<number>`count(*)`.mapWith(Number) })
      .from(collectionEntries)
      .innerJoin(cards, eq(cards.scryfallId, collectionEntries.cardId))
      .where(and(...filterConditions(userId, f)))
      .then(([r]) => r.n),
  );
}

/**
 * Pide la página; si viene vacía estando más allá de la primera, cuenta y pide la última.
 * Devuelve las filas sin la columna `total`.
 */
export async function paged<R extends { total: number }>(
  page: number,
  fetchPage: (n: number) => Promise<R[]>,
  count: () => Promise<number>,
  size = PAGE_SIZE,
): Promise<{ rows: Omit<R, "total">[]; total: number; page: number; pages: number }> {
  let n = page;
  let rows = await fetchPage(n);
  let total = rows[0]?.total ?? 0;
  if (!rows.length && n > 1) {
    total = await count();
    n = pageCount(total, size);
    rows = total ? await fetchPage(n) : [];
  }
  return { rows: rows.map(omitTotal), total, page: n, pages: pageCount(total, size) };
}

/** Quita la columna `total` (el conteo de la ventana) de una fila. */
export function omitTotal<R extends { total: number }>(row: R): Omit<R, "total"> {
  const r: Partial<R> = { ...row };
  delete r.total;
  return r as Omit<R, "total">;
}

export type CollectionRow = Awaited<ReturnType<typeof listCollection>>[number];

export async function collectionSummary(
  userId: string,
): Promise<{ total: number; distinct: number; valueUsd: number }> {
  const [row] = await db
    .select({
      total: sql<string>`coalesce(sum(${collectionEntries.quantity}), 0)`,
      distinct: sql<string>`count(distinct ${cards.oracleId}) + count(distinct case when ${cards.oracleId} is null then ${cards.scryfallId} end)`,
      value: sql<string>`coalesce(sum(${collectionEntries.quantity} * coalesce(${unitPrice}::numeric, 0)), 0)`,
    })
    .from(collectionEntries)
    .innerJoin(cards, eq(cards.scryfallId, collectionEntries.cardId))
    .where(eq(collectionEntries.userId, userId));
  return {
    total: Number(row.total),
    distinct: Number(row.distinct),
    valueUsd: Math.round(Number(row.value) * 100) / 100,
  };
}

export async function listUserSets(userId: string): Promise<{ code: string; name: string }[]> {
  return db
    .selectDistinct({ code: cards.setCode, name: cards.setName })
    .from(collectionEntries)
    .innerJoin(cards, eq(cards.scryfallId, collectionEntries.cardId))
    .where(eq(collectionEntries.userId, userId))
    .orderBy(asc(cards.setName));
}

/** Clave de carta en SQL: igual que `cardKey` de sets.ts (oracle_id o, si falta, el nombre). */
const cardKeySql = sql<string>`coalesce(${cards.oracleId}::text, ${cards.name})`;

/** Cantidad que tengo de cada carta (todas sus versiones) dentro de una expansión. */
export async function ownedBySet(userId: string, setCode: string): Promise<Map<string, number>> {
  const rows = await db
    .select({ key: cardKeySql, qty: sql<string>`sum(${collectionEntries.quantity})` })
    .from(collectionEntries)
    .innerJoin(cards, eq(cards.scryfallId, collectionEntries.cardId))
    .where(and(eq(collectionEntries.userId, userId), eq(cards.setCode, setCode)))
    .groupBy(cardKeySql);
  return new Map(rows.map((r) => [r.key, Number(r.qty)]));
}

/** Expansiones en las que tengo cartas: cuántas distintas y cuántas copias en total. */
export async function setsSummary(
  userId: string,
): Promise<{ code: string; name: string; distinct: number; total: number; released: string | null }[]> {
  const rows = await db
    .select({
      code: cards.setCode,
      name: cards.setName,
      released: sql<string | null>`min(${cards.releasedAt})`,
      distinct: sql<string>`count(distinct ${cardKeySql})`,
      total: sql<string>`sum(${collectionEntries.quantity})`,
    })
    .from(collectionEntries)
    .innerJoin(cards, eq(cards.scryfallId, collectionEntries.cardId))
    .where(eq(collectionEntries.userId, userId))
    .groupBy(cards.setCode, cards.setName)
    .orderBy(asc(cards.setName));
  return rows.map((r) => ({ ...r, distinct: Number(r.distinct), total: Number(r.total) }));
}
