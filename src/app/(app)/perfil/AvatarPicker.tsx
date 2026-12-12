"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Avatar } from "@/components/Avatar";
import { CardSearch } from "@/components/CardSearch";
import { Button } from "@/components/ui";
import { artCrop } from "@/lib/contact";
import type { CardData } from "@/lib/scryfall";
import { setAvatarAction } from "./actions";

export function AvatarPicker({
  name,
  avatarUrl,
  avatarName,
}: {
  name: string;
  avatarUrl: string | null;
  avatarName: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [card, setCard] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const changeRef = useRef<HTMLButtonElement>(null);

  function save(id: string | null) {
    setMessage(null);
    startTransition(async () => {
      try {
        const r = await setAvatarAction(id);
        if (r.ok) {
          setMessage({ text: id ? "Guardaste tu avatar." : "Quitaste tu avatar.", error: false });
          setOpen(false);
          setCard(null);
          // El panel o el botón "Quitar" desaparecen: el foco vuelve a "Cambiar avatar".
          requestAnimationFrame(() => changeRef.current?.focus());
        } else setMessage({ text: r.error, error: true });
      } catch {
        setMessage({ text: "No se pudo guardar. Intenta de nuevo.", error: true });
      }
    });
  }

  return (
    <section aria-labelledby="avatar-h" className="flex flex-col gap-4 rounded-xl border border-line bg-surface/60 p-4 sm:p-5">
      <h2 id="avatar-h" className="font-display text-xl font-medium">
        Avatar
      </h2>
      <div className="flex flex-wrap items-center gap-4">
        <Avatar url={avatarUrl} name={name} size="xl" />
        <div className="flex flex-col gap-2">
          <p className="text-muted">
            {avatarName ? (
              <>
                El arte de <span className="text-ink">{avatarName}</span>
              </>
            ) : (
              "Elige el arte de cualquier carta de Magic."
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button ref={changeRef} type="button" variant="quiet" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
              {open ? "Cancelar" : "Cambiar avatar"}
            </Button>
            {avatarName && !open && (
              <Button type="button" variant="quiet" disabled={pending} onClick={() => save(null)}>
                Quitar avatar
              </Button>
            )}
          </div>
        </div>
      </div>
      <p role="status" aria-live="polite" className={message?.error ? "text-danger" : "text-ok"}>
        {message?.text}
      </p>
      {open && (
        <div className="flex flex-col gap-4">
          <CardSearch label="¿De qué carta?" inputRef={inputRef} onSelect={setCard} />
          {card && <ArtGrid key={card} name={card} disabled={pending} onPick={(id) => save(id)} />}
        </div>
      )}
    </section>
  );
}

function ArtGrid({ name, disabled, onPick }: { name: string; disabled: boolean; onPick: (id: string) => void }) {
  const [prints, setPrints] = useState<CardData[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch(`/api/scryfall/prints?name=${encodeURIComponent(name)}`, { signal: ctrl.signal })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.error);
        setPrints((body.prints as CardData[]).filter((p) => p.imageNormal));
      })
      .catch((e) => {
        if (e.name !== "AbortError") setError("Scryfall no responde, intenta de nuevo.");
      });
    return () => ctrl.abort();
  }, [name]);

  if (error) return <p role="alert" className="text-danger">{error}</p>;
  if (!prints) return <p className="text-muted" aria-live="polite">Buscando ediciones de {name}…</p>;
  if (!prints.length) return <p className="text-muted">No encontramos imágenes de {name}.</p>;

  return (
    <div role="group" aria-label={`Ediciones de ${name}`} className="flex flex-col gap-2">
      <p className="text-sm text-muted">Toca el arte que quieres usar.</p>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-3">
        {prints.map((p) => (
          <li key={p.scryfallId}>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onPick(p.scryfallId)}
              aria-label={`Usar el arte de ${p.name} (${p.setCode.toUpperCase()} #${p.collectorNumber})`}
              className="group flex w-full flex-col items-center gap-1 rounded-lg p-1 hover:bg-raised disabled:opacity-50"
            >
              <span className="size-20 overflow-hidden rounded-full bg-felt ring-2 ring-line transition group-hover:ring-brass group-focus-visible:ring-brass">
                {/* eslint-disable-next-line @next/next/no-img-element -- recorte de Scryfall */}
                <img src={artCrop(p.imageNormal!)} alt="" loading="lazy" className="size-full object-cover" />
              </span>
              <span className="text-xs text-muted">
                {p.setCode.toUpperCase()} #{p.collectorNumber}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
