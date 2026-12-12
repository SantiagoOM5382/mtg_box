"use client";

import { useActionState } from "react";
import { IconPlus } from "@/components/icons";
import { Button, inputClass } from "@/components/ui";
import { createDeckAction, type FormState } from "./actions";

export function NewDeckForm({ suggestedName }: { suggestedName: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createDeckAction, undefined);

  return (
    <form
      action={action}
      className="flex flex-col justify-center gap-3 rounded-xl border-2 border-dashed border-line p-4 transition-colors focus-within:border-brass/50 hover:border-brass/40"
      noValidate
    >
      <h2 className="flex items-center gap-2 font-display text-xl font-medium">
        <IconPlus className="size-5 text-brass" />
        Nuevo mazo
      </h2>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-40 flex-1 flex-col gap-1.5">
          <span className="text-sm font-medium text-muted">Nombre</span>
          <input
            name="name"
            defaultValue={suggestedName}
            maxLength={60}
            required
            className={inputClass}
            aria-invalid={!!state?.error}
          />
        </label>
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-medium text-muted">Formato</legend>
          <div className="flex rounded-md border border-line p-0.5">
            {[
              { value: "commander", label: "Commander", hint: "100 cartas, 1 comandante" },
              { value: "standard", label: "Standard", hint: "60 + banquillo de 15" },
            ].map((f, i) => (
              <label
                key={f.value}
                title={f.hint}
                className="flex min-h-11 cursor-pointer items-center rounded px-3 text-muted has-[:checked]:bg-brass has-[:checked]:font-medium has-[:checked]:text-brass-ink has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brass"
              >
                <input type="radio" name="format" value={f.value} defaultChecked={i === 0} className="sr-only" />
                {f.label}
              </label>
            ))}
          </div>
        </fieldset>
        <Button type="submit" disabled={pending}>
          {pending ? "Creando…" : "Crear mazo"}
        </Button>
      </div>
      {state?.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
    </form>
  );
}
