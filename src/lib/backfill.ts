import { and, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { cards, collectionEntries } from "@/db/schema";
import { getCardsByIds } from "./scryfall";

/**
 * Las cartas agregadas antes de guardar texto y legalidad no los tienen: se piden a Scryfall en lote
 * y se guardan. Devuelve cuántas cartas se completaron.
 */
export async function ensureCardDetails(userId: string): Promise<number> {
  const missing = await db
    .selectDistinct({ id: cards.scryfallId })
    .from(cards)
    .innerJoin(collectionEntries, eq(collectionEntries.cardId, cards.scryfallId))
    .where(
      and(
        eq(collectionEntries.userId, userId),
        or(isNull(cards.oracleText), isNull(cards.legalities), sql`${cards.legalities} = '{}'::jsonb`),
      ),
    );
  if (!missing.length) return 0;
  const fetched = await getCardsByIds(missing.map((m) => m.id));
  for (const c of fetched) {
    await db
      .update(cards)
      .set({ oracleText: c.oracleText ?? "", legalities: c.legalities, updatedAt: new Date() })
      .where(inArray(cards.scryfallId, [c.scryfallId]));
  }
  return fetched.length;
}
