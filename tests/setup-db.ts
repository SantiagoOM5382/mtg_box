import { sql } from "drizzle-orm";
import { db } from "@/db";

export async function resetDb() {
  await db.execute(sql`truncate table deck_cards, decks, collection_entries, cards, users restart identity cascade`);
}

export { db };
