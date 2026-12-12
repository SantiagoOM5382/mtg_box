import { describe, expect, it } from "vitest";
import { isPublicPath, isUuid } from "@/lib/routes";

describe("isPublicPath", () => {
  it("deja pasar sin sesión el inicio, los perfiles y el directorio", () => {
    for (const p of ["/", "/u/alexis", "/u/alexis/decks/x", "/jugadores", "/jugadores/"]) {
      expect(isPublicPath(p), p).toBe(true);
    }
  });
  it("el detalle de una carta es público (datos de Scryfall, nada del usuario)", () => {
    expect(isPublicPath("/api/cards/abc")).toBe(true);
  });
  it("el resto sigue siendo privado", () => {
    for (const p of ["/collection", "/perfil", "/user", "/uploads", "/u", "/decks", "/jugadoresx", "/api/export", "/api/scryfall/prints", "/api/cards"]) {
      expect(isPublicPath(p), p).toBe(false);
    }
  });
});

describe("isUuid", () => {
  it("solo acepta UUID reales", () => {
    expect(isUuid("8d1691bd-5194-4f1e-981f-6d5ef808ed4e")).toBe(true);
    expect(isUuid("-".repeat(36))).toBe(false);
    expect(isUuid("nope")).toBe(false);
  });
});
