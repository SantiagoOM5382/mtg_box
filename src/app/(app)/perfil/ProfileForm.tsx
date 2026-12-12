"use client";

import Link from "next/link";
import { useActionState, useState, type ReactNode } from "react";
import { Avatar } from "@/components/Avatar";
import { Button, Field, inputClass } from "@/components/ui";
import { DECK_FORMATS } from "@/db/schema";
import { FORMAT_LABEL } from "@/lib/deck-rules";
import type { ProfileInput } from "@/lib/profile";
import { saveProfileAction, type ProfileState } from "./actions";

type Deck = { id: string; name: string; format: (typeof DECK_FORMATS)[number] };

const checkClass =
  "size-5 shrink-0 accent-[var(--color-brass)] focus-visible:outline-2 focus-visible:outline-brass";

export function ProfileForm({
  initial,
  decks,
  name,
  avatarUrl,
  avatarSlot,
}: {
  initial: ProfileInput;
  decks: Deck[];
  name: string;
  avatarUrl: string | null;
  /** El selector de avatar va entre la vista previa y el formulario (guarda por su cuenta). */
  avatarSlot: ReactNode;
}) {
  const [dirty, setDirty] = useState(false);
  const [state, action, pending] = useActionState<ProfileState, FormData>(async (prev, form) => {
    const r = await saveProfileAction(prev, form);
    if (r.ok) setDirty(false);
    return r;
  }, {});
  const v = state.values ?? initial;
  // Clave para que los campos tomen los valores enviados cuando el guardado falla.
  const formKey = state.values ? JSON.stringify(state.values) : "inicial";
  const [handle, setHandle] = useState(v.handle);
  const [bio, setBio] = useState(v.bio);
  const [formats, setFormats] = useState<string[]>(v.formats);
  const [isPublic, setIsPublic] = useState(v.isPublic);
  const [copied, setCopied] = useState(false);
  const err = (f: keyof ProfileInput) => (state.field === f ? state.error : undefined);
  const savedHandle = state.ok ? state.handle : initial.handle;
  const savedPublic = state.ok ? state.isPublic : initial.isPublic;

  async function copy() {
    await navigator.clipboard.writeText(`${window.location.origin}/u/${savedHandle}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const shownHandle = handle.trim().toLowerCase();

  return (
    <div className="flex flex-col gap-6">
      <ProfilePreview
        name={name}
        handle={shownHandle}
        avatarUrl={avatarUrl}
        formats={formats}
        bio={bio}
        isPublic={isPublic}
      />

      {savedPublic && savedHandle && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-brass/50 bg-brass/10 px-4 py-3">
          <p className="flex-1">
            Tu gabinete está en <strong className="text-brass">/u/{savedHandle}</strong>
          </p>
          <Button type="button" variant="quiet" size="sm" onClick={copy}>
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

      {avatarSlot}

      <form
        key={formKey}
        action={action}
        onChange={() => setDirty(true)}
        className="flex flex-col gap-6"
        noValidate
      >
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

        <Section title="Tu gabinete público">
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
          <input
            type="checkbox"
            name="isPublic"
            checked={isPublic}
            onChange={(e) => setIsPublic(e.target.checked)}
            className={checkClass}
          />
          <span>
            <span className="font-medium">Hacer público mi gabinete</span>
            <span className="block text-sm text-muted">Cualquiera con el enlace verá tu colección y tus mazos.</span>
          </span>
        </label>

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
        </Section>

        <Section title="Lo que juegas">
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-medium text-muted">Formatos que juego</legend>
          <div className="flex flex-wrap gap-2">
            {DECK_FORMATS.map((f) => (
              <label
                key={f}
                className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-line px-3 has-[:checked]:border-brass/60 has-[:checked]:bg-raised"
              >
                <input
                  type="checkbox"
                  name="formats"
                  value={f}
                  checked={formats.includes(f)}
                  onChange={(e) =>
                    setFormats((cur) => (e.target.checked ? [...cur, f] : cur.filter((x) => x !== f)))
                  }
                  className={checkClass}
                />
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

        </Section>

        <Section title="Contacto y precios">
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


        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" name="showPrices" defaultChecked={v.showPrices} className={checkClass} />
          <span>Mostrar precios y el valor de mi colección</span>
        </label>

        </Section>

        <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 flex items-center justify-end gap-4 rounded-xl border border-line bg-felt-deep/95 px-4 py-3 shadow-float backdrop-blur-md sm:bottom-4">
          <p aria-live="polite" className="text-sm text-muted">
            {dirty ? "Cambios sin guardar" : ""}
          </p>
          <Button type="submit" disabled={pending}>
            {pending ? "Guardando…" : "Guardar perfil"}
          </Button>
        </div>
      </form>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-5 rounded-xl border border-line bg-surface/60 p-4 sm:p-5">
      <h2 className="font-display text-xl font-medium">{title}</h2>
      {children}
    </section>
  );
}

/** Cómo se verá la cabecera del perfil público; cambia mientras se escribe. */
function ProfilePreview({
  name,
  handle,
  avatarUrl,
  formats,
  bio,
  isPublic,
}: {
  name: string;
  handle: string;
  avatarUrl: string | null;
  formats: string[];
  bio: string;
  isPublic: boolean;
}) {
  return (
    <figure className="flex flex-col gap-2">
      <div className="relative overflow-hidden rounded-2xl border border-line bg-felt-deep">
        {avatarUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- recorte de Scryfall a pantalla completa
          <img src={avatarUrl} alt="" className="absolute inset-0 size-full object-cover opacity-60" />
        )}
        <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-felt-night via-felt-night/80 to-felt-night/30" />
        <div className="relative flex flex-wrap items-center gap-4 p-5 sm:p-6">
          <Avatar url={avatarUrl} name={name} size="xl" />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <p className="truncate font-display text-3xl leading-tight">{name}</p>
            <p className="text-brass">@{handle || "tu-apodo"}</p>
            {formats.length > 0 && (
              <p className="flex flex-wrap gap-1.5">
                {DECK_FORMATS.filter((f) => formats.includes(f)).map((f) => (
                  <span key={f} className="rounded-full bg-felt-night/60 px-2.5 py-0.5 text-sm ring-1 ring-line">
                    {FORMAT_LABEL[f]}
                  </span>
                ))}
              </p>
            )}
            {bio.trim() && <p className="max-w-prose text-ink/85">{bio}</p>}
          </div>
        </div>
      </div>
      <figcaption className="text-sm text-muted">
        {isPublic
          ? "Así te verán en tu perfil público."
          : "Vista previa. Tu gabinete no es público hasta que lo actives y guardes."}
      </figcaption>
    </figure>
  );
}
