"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUserId } from "@/auth";
import { DECK_FORMATS, DECK_ZONES } from "@/db/schema";
import {
  addToDeck,
  changeDeckCard,
  createDeck,
  deleteDeck,
  moveDeckCard,
  renameDeck,
  searchAvailable,
} from "@/lib/decks";

const uuid = z.uuid();
const zone = z.enum(DECK_ZONES);
const deckName = z.string().trim().min(1, "Escribe un nombre.").max(60, "Máximo 60 caracteres.");

export type FormState = { error?: string } | undefined;
export type DeckActionResult = { ok: true; quantity?: number } | { ok: false; error: string };

function refresh(deckId?: string) {
  revalidatePath("/decks");
  if (deckId) revalidatePath(`/decks/${deckId}`);
  revalidatePath("/collection");
}

const notFound = { ok: false, error: "Ese mazo o esa carta ya no existe. Recarga la página." } as const;
const noCopies = (free: number) =>
  ({
    ok: false,
    error: free === 0 ? "No te quedan copias libres de esa carta." : `Solo te ${free === 1 ? "queda 1 copia libre" : `quedan ${free} copias libres`}.`,
  }) as const;

export async function createDeckAction(_prev: FormState, form: FormData): Promise<FormState> {
  const userId = await requireUserId();
  const parsed = z
    .object({ name: deckName, format: z.enum(DECK_FORMATS, "Elige el formato.") })
    .safeParse({ name: form.get("name"), format: form.get("format") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const id = await createDeck(userId, parsed.data.name, parsed.data.format);
  revalidatePath("/decks");
  redirect(`/decks/${id}`);
}

export async function renameDeckAction(_prev: FormState, form: FormData): Promise<FormState> {
  const userId = await requireUserId();
  const id = form.get("id");
  const name = deckName.safeParse(form.get("name"));
  if (!uuid.safeParse(id).success) return { error: "Mazo no válido." };
  if (!name.success) return { error: name.error.issues[0].message };
  await renameDeck(userId, id as string, name.data);
  refresh(id as string);
  return {};
}

export async function deleteDeckAction(deckId: string): Promise<void> {
  const userId = await requireUserId();
  if (uuid.safeParse(deckId).success) await deleteDeck(userId, deckId);
  refresh();
  redirect("/decks");
}

export async function addToDeckAction(
  deckId: string,
  entryId: string,
  to: string,
  qty: number,
): Promise<DeckActionResult> {
  const userId = await requireUserId();
  const z1 = zone.safeParse(to);
  if (!uuid.safeParse(deckId).success || !uuid.safeParse(entryId).success || !z1.success) return notFound;
  if (!Number.isInteger(qty) || qty < 1 || qty > 99) return { ok: false, error: "Cantidad no válida." };
  const r = await addToDeck(userId, deckId, entryId, z1.data, qty);
  if (!r.ok) return r.error === "NO_COPIES" ? noCopies(r.free) : notFound;
  refresh(deckId);
  return { ok: true };
}

export async function changeDeckCardAction(
  deckId: string,
  entryId: string,
  at: string,
  delta: number,
): Promise<DeckActionResult> {
  const userId = await requireUserId();
  const z1 = zone.safeParse(at);
  if (!uuid.safeParse(deckId).success || !uuid.safeParse(entryId).success || !z1.success) return notFound;
  if (!Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 999) return { ok: false, error: "Cantidad no válida." };
  const r = await changeDeckCard(userId, deckId, entryId, z1.data, delta);
  if (!r.ok) return r.error === "NO_COPIES" ? noCopies(r.free) : notFound;
  refresh(deckId);
  return { ok: true, quantity: r.quantity };
}

export async function moveDeckCardAction(
  deckId: string,
  entryId: string,
  from: string,
  to: string,
): Promise<DeckActionResult> {
  const userId = await requireUserId();
  const f = zone.safeParse(from);
  const t = zone.safeParse(to);
  if (!uuid.safeParse(deckId).success || !uuid.safeParse(entryId).success || !f.success || !t.success) return notFound;
  const r = await moveDeckCard(userId, deckId, entryId, f.data, t.data);
  if (!r.ok) return notFound;
  refresh(deckId);
  return { ok: true };
}

export async function searchAvailableAction(q: string) {
  const userId = await requireUserId();
  return searchAvailable(userId, String(q ?? "").slice(0, 100));
}
