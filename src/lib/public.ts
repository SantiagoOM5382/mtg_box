import { and, asc, desc, eq, ilike, isNotNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { cards, collectionEntries, deckCards, decks, users, type DeckFormat } from "@/db/schema";
import { collectionSummary, filterConditions, omitTotal, paged, unitPrice } from "./collection";
import { getDeck, listDecks } from "./decks";
import type { CollectionFilters } from "./filters";
import { PAGE_SIZE } from "./pagination";
import { normalizeHandle } from "./profile";

/**
 * Todo lo que se muestra sin sesión pasa por aquí. Nada de este archivo devuelve email, estado de las
 * copias, copias libres ni en qué mazo está cada copia; los precios solo si el dueño los muestra.
 */

export type PublicProfile = {
  userId: string;
  handle: string;
  name: string;
  formats: DeckFormat[];
  bio: string | null;
  contactUrl: string | null;
  showPrices: boolean;
  featuredDeckId: string | null;
  /** Avatar propio o, si no hay, el recorte del arte del comandante destacado. */
  avatarUrl: string | null;
};

export async function getPublicProfile(handle: string): Promise<PublicProfile | null> {
  const h = normalizeHandle(handle);
  if (!/^[a-z0-9_]{3,20}$/.test(h)) return null;
  const [u] = await db
    .select({
      userId: users.id,
      handle: users.handle,
      name: users.name,
      formats: users.formats,
      bio: users.bio,
      contactUrl: users.contactUrl,
      showPrices: users.showPrices,
      featuredDeckId: users.featuredDeckId,
      avatarUrl: avatarSql(),
    })
    .from(users)
    .where(and(eq(users.handle, h), eq(users.isPublic, true)));
  if (!u?.handle) return null;
  return { ...u, handle: u.handle, name: u.name?.trim() || u.handle, formats: u.formats as DeckFormat[] };
}

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (m) => `\\${m}`);
const image = sql<string | null>`max(coalesce(${collectionEntries.localImageNormal}, ${cards.imageNormal}))`;

/** Colección pública: una ficha por carta, acabado e idioma (el estado no se publica, así que se juntan). */
function publicCollectionQuery(p: PublicProfile, f: CollectionFilters) {
  const qty = sql<string>`sum(${collectionEntries.quantity})`;
  // Para cambio = copias marcadas que no están puestas en un mazo.
  const used = db
    .select({ entryId: deckCards.entryId, used: sql<number>`sum(${deckCards.quantity})`.as("used") })
    .from(deckCards)
    .groupBy(deckCards.entryId)
    .as("used");
  const tradeQty = sql<string>`sum(case when ${collectionEntries.forTrade} then greatest(${collectionEntries.quantity} - coalesce(${used.used}, 0), 0) else 0 end)`;
  const price = sql<string | null>`max(${unitPrice})`;
  const sort = f.sort === "price" && !p.showPrices ? "name" : (f.sort ?? "name");
  const order = {
    name: [asc(cards.name), asc(cards.setCode)],
    set: [asc(cards.setName), asc(cards.collectorNumber)],
    qty: [desc(qty), asc(cards.name)],
    price: [sql`${price}::numeric desc nulls last`, asc(cards.name)],
  }[sort];
  return db
    .select({
      scryfallId: cards.scryfallId,
      name: cards.name,
      printedName: sql<string | null>`max(${collectionEntries.printedName})`,
      setCode: cards.setCode,
      setName: cards.setName,
      collectorNumber: cards.collectorNumber,
      rarity: cards.rarity,
      colors: cards.colors,
      finish: collectionEntries.finish,
      language: collectionEntries.language,
      quantity: qty,
      forTradeQuantity: tradeQty,
      imageNormal: image,
      unitPriceUsd: price,
      // Con GROUP BY, la ventana cuenta grupos (fichas), no copias.
      total: sql<number>`count(*) over()`.mapWith(Number),
    })
    .from(collectionEntries)
    .innerJoin(cards, eq(cards.scryfallId, collectionEntries.cardId))
    .leftJoin(used, eq(used.entryId, collectionEntries.id))
    .where(and(...filterConditions(p.userId, f)))
    .groupBy(cards.scryfallId, collectionEntries.finish, collectionEntries.language)
    .having(f.trade ? sql`${tradeQty} > 0` : undefined)
    .orderBy(...order)
    .$dynamic();
}

type PublicRaw = Awaited<ReturnType<typeof publicCollectionQuery>>[number];

function toPublicCard(p: PublicProfile, r: Omit<PublicRaw, "total">) {
  return {
    ...r,
    key: `${r.scryfallId}-${r.finish}-${r.language}`,
    quantity: Number(r.quantity),
    forTradeQuantity: Number(r.forTradeQuantity),
    unitPriceUsd: p.showPrices ? r.unitPriceUsd : null,
  };
}

export async function listPublicCollection(p: PublicProfile, f: CollectionFilters) {
  return (await publicCollectionQuery(p, f)).map((r) => toPublicCard(p, omitTotal(r)));
}

/** Una página de la colección pública (mismas fichas que `listPublicCollection`). */
export async function listPublicCollectionPage(p: PublicProfile, f: CollectionFilters, page: number) {
  const res = await paged(
    page,
    (n) => publicCollectionQuery(p, f).limit(PAGE_SIZE).offset((n - 1) * PAGE_SIZE),
    () => countPublic(p, f),
  );
  return { ...res, rows: res.rows.map((r) => toPublicCard(p, r)) };
}

async function countPublic(p: PublicProfile, f: CollectionFilters): Promise<number> {
  const sub = publicCollectionQuery(p, f).as("fichas");
  const [r] = await db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(sub);
  return r.n;
}

/** Cuántas fichas tiene la pestaña "Para cambio", sin traerlas. */
export function countPublicTrade(p: PublicProfile): Promise<number> {
  return countPublic(p, { trade: true });
}

export type PublicCard = Awaited<ReturnType<typeof listPublicCollection>>[number];

export async function publicSummary(p: PublicProfile) {
  const [s, [{ n }]] = await Promise.all([
    collectionSummary(p.userId),
    db.select({ n: sql<string>`count(*)` }).from(decks).where(eq(decks.userId, p.userId)),
  ]);
  return { total: s.total, distinct: s.distinct, decks: Number(n), valueUsd: p.showPrices ? s.valueUsd : null };
}

/** Mazos con su conteo e imagen del comandante (nada privado en `listDecks`). */
export async function listPublicDecks(p: PublicProfile) {
  return listDecks(p.userId);
}

export async function getPublicDeck(p: PublicProfile, deckId: string) {
  const deck = await getDeck(p.userId, deckId);
  if (!deck) return null;
  // Una línea por carta, acabado, idioma y zona: el estado de cada copia no se publica.
  const merged = new Map<string, (typeof deck.cards)[number]>();
  for (const c of deck.cards) {
    const k = [c.setCode, c.collectorNumber, c.finish, c.language, c.zone].join("|");
    const prev = merged.get(k);
    merged.set(k, prev ? { ...prev, quantity: prev.quantity + c.quantity } : c);
  }
  return {
    id: deck.id,
    name: deck.name,
    format: deck.format,
    cards: [...merged.entries()].map(([key, c]) => ({
      key,
      zone: c.zone,
      quantity: c.quantity,
      scryfallId: c.scryfallId,
      name: c.name,
      printedName: c.printedName,
      typeLine: c.typeLine,
      manaValue: c.manaValue,
      colorIdentity: c.colorIdentity,
      setCode: c.setCode,
      collectorNumber: c.collectorNumber,
      finish: c.finish,
      language: c.language,
      imageSmall: c.imageSmall,
      imageNormal: c.imageNormal,
    })),
  };
}

/** Imagen del comandante de un mazo (la primera, si hay dos). */
const commanderImageOf = (deckId: unknown) => sql<string | null>`(
  select min(coalesce(${collectionEntries.localImageNormal}, ${cards.imageNormal}))
  from ${deckCards}
  join ${collectionEntries} on ${collectionEntries.id} = ${deckCards.entryId}
  join ${cards} on ${cards.scryfallId} = ${collectionEntries.cardId}
  where ${deckCards.deckId} = ${deckId} and ${deckCards.zone} = 'commander'
)`;

/** Avatar propio o recorte del arte del comandante del mazo destacado. */
const avatarSql = () =>
  sql<string | null>`coalesce(${users.avatarUrl}, replace(${commanderImageOf(sql`${users.featuredDeckId}`)}, '/normal/', '/art_crop/'))`;

const PLAYERS_PAGE = 24;

/** Gabinetes públicos, los de actividad más reciente primero. */
export async function listPlayers({ q, page = 1 }: { q?: string; page?: number }) {
  const term = q?.trim();
  const stats = db
    .select({
      userId: collectionEntries.userId,
      cards: sql<string>`sum(${collectionEntries.quantity})`.as("cards"),
      lastAt: sql<Date>`max(${collectionEntries.updatedAt})`.as("last_at"),
    })
    .from(collectionEntries)
    .groupBy(collectionEntries.userId)
    .as("stats");
  const where = and(
    eq(users.isPublic, true),
    isNotNull(users.handle),
    term ? or(ilike(users.name, `%${escapeLike(term)}%`), ilike(users.handle, `%${escapeLike(term)}%`)) : undefined,
  );
  const res = await paged(
    page,
    (n) =>
      db
        .select({
          handle: users.handle,
          name: users.name,
          formats: users.formats,
          cards: sql<string>`coalesce(${stats.cards}, 0)`,
          avatarUrl: avatarSql(),
          total: sql<number>`count(*) over()`.mapWith(Number),
        })
        .from(users)
        .leftJoin(stats, eq(stats.userId, users.id))
        .where(where)
        .orderBy(sql`coalesce(${stats.lastAt}, ${users.createdAt}) desc`, asc(users.handle))
        .limit(PLAYERS_PAGE)
        .offset((n - 1) * PLAYERS_PAGE),
    () =>
      db
        .select({ n: sql<number>`count(*)`.mapWith(Number) })
        .from(users)
        .where(where)
        .then(([r]) => r.n),
    PLAYERS_PAGE,
  );
  const { rows, ...meta } = res;
  return {
    ...meta,
    players: rows.map((r) => ({
      handle: r.handle!,
      name: r.name?.trim() || r.handle!,
      formats: r.formats as DeckFormat[],
      cards: Number(r.cards),
      avatarUrl: r.avatarUrl,
    })),
  };
}

export async function shareImage(p: PublicProfile): Promise<string | null> {
  if (p.featuredDeckId) {
    const [{ img }] = await db.select({ img: commanderImageOf(p.featuredDeckId) }).from(sql`(select 1) as one`);
    if (img) return img;
  }
  const [last] = await db
    .select({ img: sql<string | null>`coalesce(${collectionEntries.localImageNormal}, ${cards.imageNormal})` })
    .from(collectionEntries)
    .innerJoin(cards, eq(cards.scryfallId, collectionEntries.cardId))
    .where(eq(collectionEntries.userId, p.userId))
    .orderBy(desc(collectionEntries.updatedAt))
    .limit(1);
  return last?.img ?? null;
}

/** Avatar de un usuario con el mismo respaldo que en público (para el menú y Mi perfil). */
export async function resolvedAvatar(userId: string): Promise<string | null> {
  const [r] = await db.select({ url: avatarSql() }).from(users).where(eq(users.id, userId));
  return r?.url ?? null;
}

/**
 * Cartas para la portada: las de mayor precio de los gabinetes públicos, sin repetir carta (oracle_id).
 * Si no alcanzan (o nadie es público), se completa con otras cartas guardadas. Solo id, nombre e imagen: nada del dueño ni precios.
 */
export async function showcaseCards(
  limit = 7,
): Promise<{ scryfallId: string; name: string; imageNormal: string }[]> {
  const cols = {
    scryfallId: cards.scryfallId,
    oracleId: cards.oracleId,
    name: cards.name,
    imageNormal: cards.imageNormal,
  };
  const byPrice = sql`${cards.priceUsd} desc nulls last`;
  const pool = limit * 8;
  const fromCards = () =>
    db.select(cols).from(cards).where(isNotNull(cards.imageNormal)).orderBy(byPrice, asc(cards.name)).limit(pool);
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(users).where(eq(users.isPublic, true));
  const publicRows =
    n > 0
      ? await db
          .select(cols)
          .from(collectionEntries)
          .innerJoin(cards, eq(cards.scryfallId, collectionEntries.cardId))
          .innerJoin(users, eq(users.id, collectionEntries.userId))
          .where(and(eq(users.isPublic, true), isNotNull(cards.imageNormal)))
          .orderBy(byPrice, asc(cards.name))
          .limit(pool)
      : [];
  const seen = new Set<string>();
  const out: { scryfallId: string; name: string; imageNormal: string }[] = [];
  const take = (rows: typeof publicRows) => {
    for (const r of rows) {
      if (out.length === limit) return;
      const key = r.oracleId ?? r.scryfallId;
      if (seen.has(key) || !r.imageNormal) continue;
      seen.add(key);
      out.push({ scryfallId: r.scryfallId, name: r.name, imageNormal: r.imageNormal });
    }
  };
  take(publicRows);
  // Si los gabinetes públicos no alcanzan, se completa con otras cartas guardadas (solo nombre e imagen).
  if (out.length < limit) take(await fromCards());
  return out;
}
