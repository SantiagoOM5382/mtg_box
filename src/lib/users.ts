import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export const registerSchema = z.object({
  name: z.string().trim().max(80).optional(),
  email: z.email("Escribe un email válido").transform(normalizeEmail),
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres").max(200),
});

export const loginSchema = z.object({
  email: z.string().transform(normalizeEmail),
  password: z.string().min(1),
});

export async function createUser(
  email: string,
  password: string,
  name?: string,
): Promise<{ id: string } | { error: "EMAIL_TAKEN" }> {
  const passwordHash = await bcrypt.hash(password, 10);
  const [row] = await db
    .insert(users)
    .values({ email: normalizeEmail(email), passwordHash, name: name?.trim() || null })
    .onConflictDoNothing({ target: users.email })
    .returning({ id: users.id });
  return row ?? { error: "EMAIL_TAKEN" };
}

export async function verifyUser(
  email: string,
  password: string,
): Promise<{ id: string; email: string; name: string | null } | null> {
  const [u] = await db.select().from(users).where(eq(users.email, normalizeEmail(email)));
  if (!u) return null;
  if (!(await bcrypt.compare(password, u.passwordHash))) return null;
  return { id: u.id, email: u.email, name: u.name };
}
