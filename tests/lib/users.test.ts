import { beforeEach, describe, expect, it } from "vitest";
import { createUser, registerSchema, verifyUser } from "@/lib/users";
import { resetDb } from "../setup-db";

describe("usuarios", () => {
  beforeEach(resetDb);

  it("registra con email normalizado y verifica la contraseña", async () => {
    const r = await createUser(" Ana@Mail.com ", "secreto123", "Ana");
    expect(r).toHaveProperty("id");
    const u = await verifyUser("ana@mail.com", "secreto123");
    expect(u).toMatchObject({ email: "ana@mail.com", name: "Ana" });
    expect(await verifyUser("ANA@MAIL.COM ", "secreto123")).not.toBeNull();
  });

  it("rechaza contraseña errada y usuario inexistente", async () => {
    await createUser("ana@mail.com", "secreto123");
    expect(await verifyUser("ana@mail.com", "otra-cosa")).toBeNull();
    expect(await verifyUser("nadie@mail.com", "secreto123")).toBeNull();
  });

  it("no permite registrar el mismo email dos veces", async () => {
    await createUser("ana@mail.com", "secreto123");
    expect(await createUser("ANA@mail.com", "secreto456")).toEqual({ error: "EMAIL_TAKEN" });
  });

  it("el esquema exige email válido y contraseña de 8+ caracteres", () => {
    expect(registerSchema.safeParse({ email: "ana@mail.com", password: "1234567" }).success).toBe(false);
    expect(registerSchema.safeParse({ email: "no-es-email", password: "12345678" }).success).toBe(false);
    expect(registerSchema.safeParse({ email: "ana@mail.com", password: "12345678" }).success).toBe(true);
  });
});
