"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button, Field, inputClass } from "@/components/ui";
import { loginAction, registerAction, type AuthFormState } from "./actions";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const isRegister = mode === "register";
  const [state, action, pending] = useActionState<AuthFormState, FormData>(
    isRegister ? registerAction : loginAction,
    {},
  );
  const fe = state.fieldErrors ?? {};

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <h1 className="font-display text-2xl font-medium">
        {isRegister ? "Crea tu cuenta" : "Entra a tu colección"}
      </h1>

      {state.error && (
        <p role="alert" className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-danger">
          {state.error}
        </p>
      )}

      {isRegister && (
        <Field label="Nombre (opcional)" error={fe.name}>
          <input name="name" autoComplete="name" className={inputClass} />
        </Field>
      )}
      <Field label="Email" error={fe.email}>
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state.email}
          className={inputClass}
          aria-invalid={!!fe.email}
        />
      </Field>
      <Field
        label="Contraseña"
        error={fe.password}
        hint={isRegister ? "Mínimo 8 caracteres." : undefined}
      >
        <input
          name="password"
          type="password"
          autoComplete={isRegister ? "new-password" : "current-password"}
          required
          className={inputClass}
          aria-invalid={!!fe.password}
        />
      </Field>

      <Button type="submit" disabled={pending}>
        {pending ? "Un momento…" : isRegister ? "Crear cuenta" : "Entrar"}
      </Button>

      <p className="text-muted">
        {isRegister ? "¿Ya tienes cuenta? " : "¿Aún no tienes cuenta? "}
        <Link href={isRegister ? "/login" : "/register"} className="text-brass underline-offset-4 hover:underline">
          {isRegister ? "Inicia sesión" : "Regístrate"}
        </Link>
      </p>
    </form>
  );
}
