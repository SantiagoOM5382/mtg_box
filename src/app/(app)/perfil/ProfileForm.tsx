"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Button, Field, inputClass } from "@/components/ui";
import { DECK_FORMATS } from "@/db/schema";
import { FORMAT_LABEL } from "@/lib/deck-rules";
import type { ProfileInput } from "@/lib/profile";
import { saveProfileAction, type ProfileState } from "./actions";

type Deck = { id: string; name: string; format: (typeof DECK_FORMATS)[number] };

const checkClass =
  "size-5 shrink-0 accent-[var(--color-brass)] focus-visible:outline-2 focus-visible:outline-brass";

export function ProfileForm({ initial, decks }: { initial: ProfileInput; decks: Deck[] }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(saveProfileAction, {});
  const v = state.values ?? initial;
  // Clave para que los campos tomen los valores enviados cuando el guardado falla.
  const formKey = state.values ? JSON.stringify(state.values) : "inicial";
  const [handle, setHandle] = useState(v.handle);
  const [bio, setBio] = useState(v.bio);
  const [copied, setCopied] = useState(false);
  const err = (f: keyof ProfileInput) => (state.field === f ? state.error : undefined);
  const savedHandle = state.ok ? state.handle : initial.handle;
  const savedPublic = state.ok ? state.isPublic : initial.isPublic;

  async function copy() {
    await navigator.clipboard.writeText(`${window.location.origin}/u/${savedHandle}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="flex flex-col gap-5">
      {savedPublic && savedHandle && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-brass/50 bg-brass/10 px-4 py-3">
          <p className="flex-1">
            Tu gabinete está en <strong className="text-brass">/u/{savedHandle}</strong>
          </p>
          <Button type="button" variant="quiet" onClick={copy}>
            {copied ? "Enlace copiado" : "Copiar enlace"}
          </Button>
          <Link
            href={`/u/${savedHandle}`}
            className="inline-flex min-h-11 items-center px-2 text-brass underline-offset-4 hover:underline"
          >
            Ver mi perfil público
          </Link>
        </div>
      )}

      <form key={formKey} action={action} className="flex flex-col gap-5" noValidate>
        {state.ok && (
          <p role="status" className="text-ok">
            Guardaste tu perfil.
          </p>
        )}
        {state.error && !state.field && (
          <p role="alert" className="text-danger">
            {state.error}
          </p>
        )}

        <Field
          label="Apodo"
          error={err("handle")}
          hint={`Tu enlace será /u/${handle.trim().toLowerCase() || "tu-apodo"}. De 3 a 20 letras, números o _.`}
        >
          <input
            name="handle"
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            autoComplete="off"
            maxLength={20}
            className={inputClass}
            aria-invalid={!!err("handle")}
          />
        </Field>

        <label className="flex min-h-11 items-center gap-3 rounded-md border border-line px-3 py-2">
          <input type="checkbox" name="isPublic" defaultChecked={v.isPublic} className={checkClass} />
          <span>
            <span className="font-medium">Hacer público mi gabinete</span>
            <span className="block text-sm text-muted">Cualquiera con el enlace verá tu colección y tus mazos.</span>
          </span>
        </label>

        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-medium text-muted">Formatos que juego</legend>
          <div className="flex flex-wrap gap-2">
            {DECK_FORMATS.map((f) => (
              <label key={f} className="flex min-h-11 items-center gap-2 rounded-md border border-line px-3">
                <input type="checkbox" name="formats" value={f} defaultChecked={v.formats.includes(f)} className={checkClass} />
                {FORMAT_LABEL[f]}
              </label>
            ))}
          </div>
        </fieldset>

        <Field label="Mazo destacado" error={err("featuredDeckId")} hint="Sale arriba en tu perfil, con su comandante.">
          <select name="featuredDeckId" defaultValue={v.featuredDeckId ?? ""} className={inputClass}>
            <option value="">Ninguno</option>
            {decks.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({FORMAT_LABEL[d.format]})
              </option>
            ))}
          </select>
        </Field>

        <Field
          label="Enlace de contacto"
          error={err("contactUrl")}
          hint="Tu Instagram, Facebook o WhatsApp (https://wa.me/57…). Con WhatsApp, te llega el mensaje con el nombre de la carta."
        >
          <input
            name="contactUrl"
            type="url"
            inputMode="url"
            defaultValue={v.contactUrl}
            placeholder="https://"
            maxLength={300}
            className={inputClass}
            aria-invalid={!!err("contactUrl")}
          />
        </Field>

        <Field label="Sobre mí" error={err("bio")} hint={`${bio.length}/160`}>
          <textarea
            name="bio"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={160}
            rows={2}
            placeholder="Ej. Juego Commander los viernes. Busco cartas de Final Fantasy."
            className={`${inputClass} py-2`}
            aria-invalid={!!err("bio")}
          />
        </Field>

        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" name="showPrices" defaultChecked={v.showPrices} className={checkClass} />
          <span>Mostrar precios y el valor de mi colección</span>
        </label>

        <Button type="submit" disabled={pending} className="self-start">
          {pending ? "Guardando…" : "Guardar perfil"}
        </Button>
      </form>
    </div>
  );
}
