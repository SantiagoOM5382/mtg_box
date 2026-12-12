import { isNotNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { cards } from "@/db/schema";
import { artCrop } from "./contact";

/** Un recorte de arte al azar de las cartas guardadas (sin pedir nada a Scryfall). La tabla no guarda el artista. */
export async function randomArt(): Promise<{ url: string; name: string; artist: string | null } | null> {
  const [row] = await db
    .select({ name: cards.name, image: cards.imageNormal })
    .from(cards)
    .where(isNotNull(cards.imageNormal))
    .orderBy(sql`random()`)
    .limit(1);
  return row?.image ? { url: artCrop(row.image), name: row.name, artist: null } : null;
}
