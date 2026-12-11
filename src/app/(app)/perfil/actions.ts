"use server";

import { revalidatePath } from "next/cache";
import { requireUserId } from "@/auth";
import { z } from "zod";
import { getProfile, setAvatar, updateProfile, type ProfileInput } from "@/lib/profile";

export type ProfileState = {
  ok?: boolean;
  field?: keyof ProfileInput;
  error?: string;
  /** Lo que se envió, para no perderlo si hay un error. */
  values?: ProfileInput;
  handle?: string;
  isPublic?: boolean;
};

export async function saveProfileAction(_prev: ProfileState, form: FormData): Promise<ProfileState> {
  const userId = await requireUserId();
  const before = await getProfile(userId);
  const values: ProfileInput = {
    handle: String(form.get("handle") ?? ""),
    isPublic: form.get("isPublic") === "on",
    formats: form.getAll("formats").map(String),
    contactUrl: String(form.get("contactUrl") ?? ""),
    bio: String(form.get("bio") ?? ""),
    showPrices: form.get("showPrices") === "on",
    featuredDeckId: String(form.get("featuredDeckId") ?? "") || null,
  };
  const r = await updateProfile(userId, values);
  if (!r.ok) return { ok: false, field: r.field, error: r.error, values };
  const after = await getProfile(userId);
  revalidatePath("/perfil");
  revalidatePath("/jugadores");
  for (const h of new Set([before.handle, after.handle].filter(Boolean))) revalidatePath(`/u/${h}`, "layout");
  return { ok: true, handle: after.handle, isPublic: after.isPublic };
}

export async function setAvatarAction(scryfallId: string | null): Promise<{ ok: true } | { ok: false; error: string }> {
  const userId = await requireUserId();
  if (scryfallId !== null && !z.uuid().safeParse(scryfallId).success) return { ok: false, error: "Carta no válida." };
  const r = await setAvatar(userId, scryfallId);
  if (r.ok) {
    const { handle } = await getProfile(userId);
    revalidatePath("/", "layout");
    if (handle) revalidatePath(`/u/${handle}`, "layout");
  }
  return r;
}
