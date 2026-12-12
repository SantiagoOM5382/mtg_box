"use client";

import { useActionState, useState, useTransition } from "react";
import { Button, inputClass } from "@/components/ui";
import { deleteDeckAction, renameDeckAction, type FormState } from "../actions";

export function DeckHeader({ id, name, formatLabel }: { id: string; name: string; formatLabel: string }) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, startDelete] = useTransition();
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, form) => {
    const r = await renameDeckAction(prev, form);
    if (!r?.error) setEditing(false);
    return r;
  }, undefined);

  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      {editing ? (
        <form action={action} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="id" value={id} />
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-muted">Nombre del mazo</span>
            <input name="name" defaultValue={name} maxLength={60} autoFocus className={`${inputClass} w-72 max-w-full`} />
          </label>
          <Button type="submit" disabled={pending}>
            {pending ? "Guardando…" : "Guardar nombre"}
          </Button>
          <Button type="button" variant="quiet" size="sm" className="bg-felt-night/60 backdrop-blur-sm" onClick={() => setEditing(false)}>
            Cancelar
          </Button>
          {state?.error && (
            <p role="alert" className="w-full text-sm text-danger">
              {state.error}
            </p>
          )}
        </form>
      ) : (
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-4xl font-medium leading-tight drop-shadow sm:text-5xl">{name}</h1>
          <p className="text-ink/75">{formatLabel}</p>
        </div>
      )}
      {!editing && (
        <div className="flex flex-wrap items-center gap-2">
          {confirming ? (
            <>
              <span className="rounded-md bg-felt-night/70 px-2 py-1 text-sm backdrop-blur-sm">¿Borrar el mazo? Las cartas siguen en tu colección.</span>
              <Button
                type="button"
                variant="danger"
                size="sm"
                className="bg-felt-night/60 backdrop-blur-sm"
                disabled={deleting}
                onClick={() => startDelete(() => deleteDeckAction(id))}
              >
                {deleting ? "Borrando…" : "Sí, borrar"}
              </Button>
              <Button type="button" variant="quiet" size="sm" className="bg-felt-night/60 backdrop-blur-sm" onClick={() => setConfirming(false)}>
                No
              </Button>
            </>
          ) : (
            <>
              <Button type="button" variant="quiet" size="sm" className="bg-felt-night/60 backdrop-blur-sm" onClick={() => setEditing(true)}>
                Cambiar nombre
              </Button>
              <Button type="button" variant="quiet" size="sm" className="bg-felt-night/60 backdrop-blur-sm" onClick={() => setConfirming(true)}>
                Borrar mazo
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
