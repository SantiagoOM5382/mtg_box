import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { cards, users } from "@/db/schema";
import { addToCollection } from "@/lib/collection";
import { ensureCardDetails } from "@/lib/backfill";
import normal from "../fixtures/scryfall/normal.json";
import { db, resetDb } from "../setup-db";

afterEach(() => vi.unstubAllGlobals());

describe("ensureCardDetails", () => {
  beforeEach(resetDb);

  it("completa texto y legalidad de las cartas del usuario que no los tienen", async () => {
    const [u] = await db.insert(users).values({ email: "a@a.com", passwordHash: "x" }).returning();
    const id = randomUUID();
    await addToCollection(
      u.id,
      {
        scryfallId: id, oracleId: null, name: "Lightning Bolt", setCode: "m11", setName: "Magic 2011",
        collectorNumber: "149", rarity: "common", colors: ["R"], colorIdentity: ["R"], typeLine: "Instant",
        manaValue: 1, finishes: ["nonfoil"], imageSmall: null, imageNormal: null, priceUsd: null,
        priceUsdFoil: null, releasedAt: null, oracleText: null, legalities: {},
      },
      { finish: "nonfoil", condition: "NM", quantity: 1 },
    );
    await db.update(cards).set({ legalities: null }).where(eq(cards.scryfallId, id));
    const fn = vi.fn(async () =>
      new Response(JSON.stringify({ data: [{ ...normal, id }], not_found: [] }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fn);

    expect(await ensureCardDetails(u.id)).toBe(1);
    const [row] = await db.select().from(cards).where(eq(cards.scryfallId, id));
    expect(row.oracleText).toBe("Lightning Bolt deals 3 damage to any target.");
    expect(row.legalities?.commander).toBe("legal");

    expect(await ensureCardDetails(u.id)).toBe(0);
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
