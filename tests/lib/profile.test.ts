import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import dfc from "../fixtures/scryfall/dfc.json";
import normal from "../fixtures/scryfall/normal.json";
import notFound from "../fixtures/scryfall/not-found.json";
import { artCrop } from "@/lib/contact";
import { users } from "@/db/schema";
import { createDeck, deleteDeck } from "@/lib/decks";
import { getProfile, normalizeHandle, setAvatar, updateProfile, whatsappLink, type ProfileInput } from "@/lib/profile";
import { db, resetDb } from "../setup-db";

async function newUser(email: string) {
  const [u] = await db.insert(users).values({ email, passwordHash: "x" }).returning();
  return u.id;
}

const base: ProfileInput = {
  handle: "alexis",
  isPublic: false,
  formats: [],
  contactUrl: "",
  bio: "",
  showPrices: false,
  featuredDeckId: null,
};

describe("normalizeHandle", () => {
  it("quita espacios y pasa a minúsculas", () => {
    expect(normalizeHandle("  Alexis_ND ")).toBe("alexis_nd");
  });
});

describe("whatsappLink", () => {
  it("agrega el texto a un enlace wa.me", () => {
    expect(whatsappLink("https://wa.me/573001112233", "Hola ñ")).toBe("https://wa.me/573001112233?text=Hola%20%C3%B1");
  });
  it("conserva el teléfono de api.whatsapp.com", () => {
    const u = new URL(whatsappLink("https://api.whatsapp.com/send?phone=57300", "Hola")!);
    expect(u.searchParams.get("phone")).toBe("57300");
    expect(u.searchParams.get("text")).toBe("Hola");
  });
  it("no rompe un número con + al agregar el texto", () => {
    expect(whatsappLink("https://wa.me/+573001112233", "a b")).toBe("https://wa.me/+573001112233?text=a%20b");
    expect(whatsappLink("https://api.whatsapp.com/send?phone=+57300", "Hola")).toBe(
      "https://api.whatsapp.com/send?phone=+57300&text=Hola",
    );
  });
  it("devuelve null si no es WhatsApp", () => {
    expect(whatsappLink("https://instagram.com/x", "Hola")).toBeNull();
  });
});

describe("updateProfile", () => {
  let a: string;
  let b: string;
  beforeEach(async () => {
    await resetDb();
    a = await newUser("a@a.com");
    b = await newUser("b@b.com");
  });

  it("rechaza apodos cortos, reservados o con espacios", async () => {
    expect(await updateProfile(a, { ...base, handle: "ab" })).toMatchObject({ ok: false, field: "handle" });
    expect(await updateProfile(a, { ...base, handle: "login" })).toMatchObject({ ok: false, field: "handle" });
    expect(await updateProfile(a, { ...base, handle: "Mi Apodo" })).toMatchObject({ ok: false, field: "handle" });
  });

  it("guarda el apodo normalizado y no deja repetirlo sin importar mayúsculas", async () => {
    expect(await updateProfile(a, { ...base, handle: " Alexis " })).toEqual({ ok: true });
    expect((await getProfile(a)).handle).toBe("alexis");
    expect(await updateProfile(b, { ...base, handle: "ALEXIS" })).toEqual({
      ok: false,
      field: "handle",
      error: "Ese apodo ya está en uso.",
    });
  });

  it("no deja publicar sin apodo", async () => {
    expect(await updateProfile(a, { ...base, handle: "", isPublic: true })).toEqual({
      ok: false,
      field: "handle",
      error: "Elige un apodo para publicar tu gabinete.",
    });
  });

  it("solo acepta URLs de contacto https", async () => {
    for (const contactUrl of ["javascript:alert(1)", "http://x.com", "hola"]) {
      expect(await updateProfile(a, { ...base, contactUrl })).toMatchObject({ ok: false, field: "contactUrl" });
    }
    expect(await updateProfile(a, { ...base, contactUrl: "https://wa.me/573001112233" })).toEqual({ ok: true });
    expect((await getProfile(a)).contactUrl).toBe("https://wa.me/573001112233");
    await updateProfile(a, { ...base, contactUrl: "" });
    expect((await getProfile(a)).contactUrl).toBe("");
  });

  it("limita la frase y descarta formatos desconocidos", async () => {
    expect(await updateProfile(a, { ...base, bio: "x".repeat(161) })).toMatchObject({ ok: false, field: "bio" });
    await updateProfile(a, { ...base, formats: ["commander", "vintage"] });
    expect((await getProfile(a)).formats).toEqual(["commander"]);
  });

  it("el mazo destacado debe ser mío y se limpia al borrarlo", async () => {
    const other = await createDeck(b, "Ajeno", "commander");
    expect(await updateProfile(a, { ...base, featuredDeckId: other })).toMatchObject({
      ok: false,
      field: "featuredDeckId",
    });
    const mine = await createDeck(a, "Mazo 1", "commander");
    expect(await updateProfile(a, { ...base, featuredDeckId: mine })).toEqual({ ok: true });
    expect((await getProfile(a)).featuredDeckId).toBe(mine);
    await deleteDeck(a, mine);
    expect((await getProfile(a)).featuredDeckId).toBeNull();
  });
});

describe("artCrop", () => {
  it("cambia la versión normal por el recorte de arte", () => {
    expect(artCrop("https://cards.scryfall.io/normal/front/a/b/x.jpg?1")).toBe(
      "https://cards.scryfall.io/art_crop/front/a/b/x.jpg?1",
    );
  });
});

describe("setAvatar", () => {
  let a: string;
  beforeEach(async () => {
    await resetDb();
    a = await newUser("a@a.com");
  });
  afterEach(() => vi.unstubAllGlobals());
  const reply = (status: number, body: unknown) =>
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status })));

  it("guarda el recorte de arte y el nombre de la carta", async () => {
    reply(200, normal);
    expect(await setAvatar(a, normal.id)).toEqual({ ok: true });
    const p = await getProfile(a);
    expect(p.avatarUrl).toContain("/art_crop/");
    expect(p.avatarName).toBe("Lightning Bolt");
  });

  it("con una carta de dos caras usa la cara frontal", async () => {
    reply(200, dfc);
    expect(await setAvatar(a, dfc.id)).toEqual({ ok: true });
    const front = (dfc as { card_faces: { image_uris: { art_crop: string } }[] }).card_faces[0].image_uris.art_crop;
    expect((await getProfile(a)).avatarUrl).toBe(front);
  });

  it("si Scryfall no la encuentra o no tiene imagen, no cambia nada", async () => {
    reply(200, normal);
    await setAvatar(a, normal.id);
    reply(404, notFound);
    expect(await setAvatar(a, "11111111-1111-4111-8111-111111111111")).toEqual({
      ok: false,
      error: "No encontramos esa carta.",
    });
    reply(200, { ...normal, image_uris: undefined });
    expect(await setAvatar(a, normal.id)).toEqual({ ok: false, error: "Esa edición no tiene imagen." });
    expect((await getProfile(a)).avatarName).toBe("Lightning Bolt");
  });

  it("null quita el avatar", async () => {
    reply(200, normal);
    await setAvatar(a, normal.id);
    await setAvatar(a, null);
    const p = await getProfile(a);
    expect([p.avatarUrl, p.avatarName]).toEqual([null, null]);
  });
});
