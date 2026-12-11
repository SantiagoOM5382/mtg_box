import { beforeEach, describe, expect, it } from "vitest";
import { cards, collectionEntries, users } from "@/db/schema";
import { db, resetDb } from "../setup-db";

const CARD_ID = "e3285e6b-3e79-4d7c-bf96-d920f973b80f";

async function seed() {
  const [u] = await db
    .insert(users)
    .values({ email: "a@a.com", passwordHash: "x" })
    .returning();
  await db.insert(cards).values({
    scryfallId: CARD_ID,
    name: "Lightning Bolt",
    setCode: "m11",
    setName: "Magic 2011",
    collectorNumber: "149",
    rarity: "common",
    colors: ["R"],
  });
  return u.id;
}

describe("schema", () => {
  beforeEach(resetDb);

  it("guarda una entrada de colección", async () => {
    const userId = await seed();
    await db.insert(collectionEntries).values({ userId, cardId: CARD_ID, quantity: 2 });
    const rows = await db.select().from(collectionEntries);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ finish: "nonfoil", condition: "NM", language: "en", quantity: 2 });
  });

  it("no permite la misma combinación dos veces", async () => {
    const userId = await seed();
    await db.insert(collectionEntries).values({ userId, cardId: CARD_ID, quantity: 1 });
    await expect(
      db.insert(collectionEntries).values({ userId, cardId: CARD_ID, quantity: 1 }),
    ).rejects.toThrow();
  });

  it("no permite cantidad 0", async () => {
    const userId = await seed();
    await expect(
      db.insert(collectionEntries).values({ userId, cardId: CARD_ID, quantity: 0 }),
    ).rejects.toThrow();
  });
});
