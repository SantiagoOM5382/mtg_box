"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUserId } from "@/auth";
import { CONDITIONS, FINISHES, LANGUAGES } from "@/db/schema";
import { addToCollection } from "@/lib/collection";
import { getCard, getLocalizedPrint, ScryfallError } from "@/lib/scryfall";

const addSchema = z.object({
  scryfallId: z.uuid(),
  finish: z.enum(FINISHES),
  condition: z.enum(CONDITIONS),
  language: z.enum(LANGUAGES).default("en"),
  quantity: z.number().int().min(1).max(999),
});

export type AddResult =
  | {
      ok: true;
      entryId: string;
      quantity: number;
      added: number;
      name: string;
      setCode: string;
      language: string;
      image: string | null;
    }
  | { ok: false; error: string };

export async function addCardAction(input: z.input<typeof addSchema>): Promise<AddResult> {
  const userId = await requireUserId();
  const parsed = addSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Revisa la cantidad (entre 1 y 999)." };
  const { scryfallId, finish, condition, quantity, language } = parsed.data;

  try {
    // Los datos de la carta se toman de Scryfall en el servidor, no del navegador.
    const card = await getCard(scryfallId);
    if (!card.finishes.includes(finish)) {
      return { ok: false, error: "Esa edición no existe en ese acabado." };
    }
    // Nombre e imagen en el idioma de la copia; si Scryfall no la tiene (o falla), se usan los de inglés.
    const local =
      language === "en"
        ? null
        : await getLocalizedPrint(card.setCode, card.collectorNumber, language).catch(() => null);
    const r = await addToCollection(userId, card, { finish, condition, quantity, language, local });
    revalidatePath("/collection");
    return {
      ok: true,
      entryId: r.id,
      quantity: r.quantity,
      added: quantity,
      name: local?.printedName ?? card.name,
      setCode: card.setCode,
      language,
      image: local?.imageSmall ?? card.imageSmall,
    };
  } catch (e) {
    if (e instanceof ScryfallError) return { ok: false, error: "Scryfall no responde, intenta de nuevo." };
    console.error("addCardAction", e);
    return { ok: false, error: "No se pudo guardar la carta. Intenta de nuevo." };
  }
}
