"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUserId } from "@/auth";
import { changeQuantity, InDecksError, removeEntry, setForTrade } from "@/lib/collection";

const entryId = z.uuid();

export async function changeQuantityAction(
  id: string,
  delta: 1 | -1,
): Promise<{ ok: true; quantity: number } | { ok: false; error: string }> {
  const userId = await requireUserId();
  if (!entryId.safeParse(id).success || (delta !== 1 && delta !== -1)) return { ok: false, error: "Carta no válida." };
  try {
    const quantity = await changeQuantity(userId, id, delta);
    revalidatePath("/collection");
    return { ok: true, quantity };
  } catch (e) {
    if (e instanceof InDecksError) {
      return {
        ok: false,
        error: `${e.inDecks === 1 ? "1 copia está" : `${e.inDecks} copias están`} en mazos. Sácala${e.inDecks === 1 ? "" : "s"} del mazo primero.`,
      };
    }
    throw e;
  }
}

export async function removeAction(id: string): Promise<void> {
  const userId = await requireUserId();
  if (!entryId.safeParse(id).success) return;
  await removeEntry(userId, id);
  revalidatePath("/collection");
  revalidatePath("/decks", "layout");
}

export async function setForTradeAction(id: string, value: boolean): Promise<void> {
  const userId = await requireUserId();
  if (!entryId.safeParse(id).success) return;
  await setForTrade(userId, id, value === true);
  revalidatePath("/collection");
}
