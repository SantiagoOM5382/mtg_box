import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { DECK_FORMATS, decks, users, type DeckFormat } from "@/db/schema";

export { whatsappLink } from "./contact";
import { artCrop } from "./contact";
import { getCard, ScryfallError } from "./scryfall";

export const RESERVED_HANDLES = [
  "admin", "api", "login", "register", "u", "jugadores", "perfil", "decks", "sets", "add", "collection",
] as const;

export type ProfileInput = {
  handle: string;
  isPublic: boolean;
  formats: string[];
  contactUrl: string;
  bio: string;
  showPrices: boolean;
  featuredDeckId: string | null;
};

type Result = { ok: true } | { ok: false; field: keyof ProfileInput; error: string };

export function normalizeHandle(raw: string): string {
  return raw.trim().toLowerCase();
}

const handleSchema = z
  .string()
  .regex(/^[a-z0-9_]{3,20}$/, "Usa de 3 a 20 letras minúsculas, números o _ (sin espacios).")
  .refine((h) => !(RESERVED_HANDLES as readonly string[]).includes(h), "Ese apodo está reservado.");

const contactSchema = z
  .string()
  .max(300, "Máximo 300 caracteres.")
  .refine((v) => {
    try {
      return new URL(v).protocol === "https:";
    } catch {
      return false;
    }
  }, "Pega un enlace que empiece por https:// (Instagram, Facebook o wa.me).");

export async function getProfile(
  userId: string,
): Promise<ProfileInput & { name: string | null; avatarUrl: string | null; avatarName: string | null }> {
  const [u] = await db.select().from(users).where(eq(users.id, userId));
  return {
    name: u.name,
    handle: u.handle ?? "",
    isPublic: u.isPublic,
    formats: u.formats,
    contactUrl: u.contactUrl ?? "",
    bio: u.bio ?? "",
    showPrices: u.showPrices,
    featuredDeckId: u.featuredDeckId,
    avatarUrl: u.avatarUrl,
    avatarName: u.avatarName,
  };
}

/** Pone como avatar el arte de una carta (se pide a Scryfall en el servidor) o lo quita con null. */
export async function setAvatar(
  userId: string,
  scryfallId: string | null,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!scryfallId) {
    await db.update(users).set({ avatarScryfallId: null, avatarUrl: null, avatarName: null }).where(eq(users.id, userId));
    return { ok: true };
  }
  let card;
  try {
    card = await getCard(scryfallId);
  } catch (e) {
    if (e instanceof ScryfallError && e.status === 404) return { ok: false, error: "No encontramos esa carta." };
    if (e instanceof ScryfallError) return { ok: false, error: "Scryfall no responde, intenta de nuevo." };
    throw e;
  }
  if (!card.imageNormal) return { ok: false, error: "Esa edición no tiene imagen." };
  await db
    .update(users)
    .set({ avatarScryfallId: card.scryfallId, avatarUrl: artCrop(card.imageNormal), avatarName: card.name })
    .where(eq(users.id, userId));
  return { ok: true };
}

export async function updateProfile(userId: string, input: ProfileInput): Promise<Result> {
  const handle = normalizeHandle(input.handle);
  if (handle) {
    const h = handleSchema.safeParse(handle);
    if (!h.success) return { ok: false, field: "handle", error: h.error.issues[0].message };
  } else if (input.isPublic) {
    return { ok: false, field: "handle", error: "Elige un apodo para publicar tu gabinete." };
  }
  const contactUrl = input.contactUrl.trim();
  if (contactUrl) {
    const c = contactSchema.safeParse(contactUrl);
    if (!c.success) return { ok: false, field: "contactUrl", error: c.error.issues[0].message };
  }
  const bio = input.bio.trim();
  if (bio.length > 160) return { ok: false, field: "bio", error: "Máximo 160 caracteres." };
  if (input.featuredDeckId) {
    const [d] = await db
      .select({ id: decks.id })
      .from(decks)
      .where(and(eq(decks.id, input.featuredDeckId), eq(decks.userId, userId)));
    if (!d) return { ok: false, field: "featuredDeckId", error: "Elige uno de tus mazos." };
  }
  const formats = [...new Set(input.formats)].filter((f): f is DeckFormat =>
    (DECK_FORMATS as readonly string[]).includes(f),
  );
  try {
    await db
      .update(users)
      .set({
        handle: handle || null,
        isPublic: input.isPublic,
        formats,
        contactUrl: contactUrl || null,
        bio: bio || null,
        showPrices: input.showPrices,
        featuredDeckId: input.featuredDeckId,
      })
      .where(eq(users.id, userId));
  } catch (e) {
    const code = (e as { code?: string; cause?: { code?: string } }).code ?? (e as { cause?: { code?: string } }).cause?.code;
    if (code === "23505") return { ok: false, field: "handle", error: "Ese apodo ya está en uso." };
    throw e;
  }
  return { ok: true };
}
