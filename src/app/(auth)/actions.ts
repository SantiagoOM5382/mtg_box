"use server";

import { AuthError } from "next-auth";
import { signIn, signOut } from "@/auth";
import { createUser, registerSchema } from "@/lib/users";

export type AuthFormState = {
  error?: string;
  fieldErrors?: Partial<Record<"name" | "email" | "password", string>>;
  email?: string;
};

async function signInOrError(email: string, password: string): Promise<AuthFormState> {
  try {
    await signIn("credentials", { email, password, redirectTo: "/collection" });
    return {};
  } catch (e) {
    if (e instanceof AuthError) return { error: "Email o contraseña incorrectos.", email };
    throw e; // la redirección de éxito viaja como excepción
  }
}

export async function loginAction(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const email = String(form.get("email") ?? "");
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Escribe tu email y tu contraseña.", email };
  return signInOrError(email, password);
}

export async function registerAction(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const parsed = registerSchema.safeParse({
    name: String(form.get("name") ?? "") || undefined,
    email: String(form.get("email") ?? ""),
    password: String(form.get("password") ?? ""),
  });
  const email = String(form.get("email") ?? "");
  if (!parsed.success) {
    const fieldErrors: AuthFormState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as "name" | "email" | "password";
      fieldErrors[key] ??= issue.message;
    }
    return { fieldErrors, email };
  }
  const created = await createUser(parsed.data.email, parsed.data.password, parsed.data.name);
  if ("error" in created) {
    return { fieldErrors: { email: "Ya hay una cuenta con ese email. Inicia sesión." }, email };
  }
  return signInOrError(parsed.data.email, parsed.data.password);
}

export async function logoutAction() {
  await signOut({ redirectTo: "/login" });
}
