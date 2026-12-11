"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useTransition } from "react";
import { addCardAction, type AddResult } from "@/app/(app)/add/actions";
import { CONDITIONS, LANGUAGES, type Condition, type Finish, type Language } from "@/db/schema";
import { CONDITION_LABEL, FINISH_LABEL, formatUsd, LANGUAGE_LABEL } from "@/lib/format";
import type { CardData } from "@/lib/scryfall";
import { Button, Field, inputClass } from "./ui";

/** Muestra las ediciones de una carta y agrega la elegida a la colección. */
export function PrintPicker({
  name,
  onAdded,
  language,
  onLanguageChange,
}: {
  name: string;
  onAdded: (r: Extract<AddResult, { ok: true }>) => void;
  language: Language;
  onLanguageChange: (l: Language) => void;
}) {
  const [prints, setPrints] = useState<CardData[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selected, setSelected] = useState<CardData | null>(null);

  useEffect(() => {
    // El padre monta un PrintPicker nuevo (key={name}) por cada carta, así que el estado ya arranca limpio.
    const ctrl = new AbortController();
    fetch(`/api/scryfall/prints?name=${encodeURIComponent(name)}`, { signal: ctrl.signal })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.error);
        setPrints(body.prints);
        if (body.prints.length === 1) setSelected(body.prints[0]);
      })
      .catch((e) => {
        if (e.name !== "AbortError") setLoadError("Scryfall no responde, intenta de nuevo.");
      });
    return () => ctrl.abort();
  }, [name]);

  if (loadError) return <p role="alert" className="text-danger">{loadError}</p>;
  if (!prints) return <p className="text-muted" aria-live="polite">Buscando ediciones de {name}…</p>;
  if (prints.length === 0) {
    return <p className="text-muted">No encontramos ediciones en papel de “{name}”. Revisa el nombre.</p>;
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
      <section aria-label="Ediciones" className="lg:order-1">
        <h2 className="mb-3 text-muted">
          {prints.length === 1 ? "1 edición" : `${prints.length} ediciones`} de{" "}
          <span className="font-display text-ink">{name}</span>. Toca la que tienes y luego elige si es
          normal o foil, su estado y cuántas copias.
        </h2>
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 xl:grid-cols-6">
          {prints.map((p) => {
            const on = selected?.scryfallId === p.scryfallId;
            return (
              <li key={p.scryfallId}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => setSelected(p)}
                  className={`flex w-full flex-col gap-1 rounded-md p-1 text-left ${
                    on ? "bg-raised ring-2 ring-brass" : "hover:bg-surface"
                  }`}
                >
                  {p.imageSmall ? (
                    <Image
                      src={p.imageSmall}
                      alt=""
                      width={146}
                      height={204}
                      className="aspect-[146/204] w-full rounded-[4.5%] object-cover"
                    />
                  ) : (
                    <span className="flex aspect-[146/204] w-full items-center justify-center rounded bg-surface text-xs">
                      Sin imagen
                    </span>
                  )}
                  <span className="text-sm leading-tight">
                    {p.setName}
                    <span className="block text-muted">
                      {p.setCode.toUpperCase()} #{p.collectorNumber}
                      {p.releasedAt ? `, ${p.releasedAt.slice(0, 4)}` : ""}
                    </span>
                    <span className={`block ${p.finishes.some((f) => f !== "nonfoil") ? "text-brass" : "text-muted"}`}>
                      {finishSummary(p.finishes)}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {selected && <AddForm
          key={selected.scryfallId}
          card={selected}
          onAdded={onAdded}
          language={language}
          onLanguageChange={onLanguageChange}
        />}
    </div>
  );
}

function AddForm({
  card,
  onAdded,
  language,
  onLanguageChange,
}: {
  card: CardData;
  onAdded: (r: Extract<AddResult, { ok: true }>) => void;
  language: Language;
  onLanguageChange: (l: Language) => void;
}) {
  const [finish, setFinish] = useState<Finish>((card.finishes[0] as Finish) ?? "nonfoil");
  const [condition, setCondition] = useState<Condition>("NM");
  // Se guarda el texto tal cual para poder borrar y teclear; se ajusta a 1..999 al usarlo.
  const [qtyText, setQtyText] = useState("1");
  const quantity = Math.max(1, Math.min(999, Math.trunc(Number(qtyText)) || 1));
  const setQuantity = (f: (q: number) => number) => setQtyText(String(f(quantity)));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    // En pantallas angostas el panel queda arriba de la lista: llevarlo a la vista al elegir edición.
    if (!window.matchMedia("(min-width: 1024px)").matches) {
      formRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    }
  }, []);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    startTransition(async () => {
      try {
        const r = await addCardAction({ scryfallId: card.scryfallId, finish, condition, quantity, language });
        if (r.ok) onAdded(r);
        else setError(r.error);
      } catch {
        setError("No se pudo guardar la carta. Revisa tu conexión e intenta de nuevo.");
      }
    });
  }

  const price = finish === "nonfoil" ? card.priceUsd : card.priceUsdFoil;

  return (
    <form
      ref={formRef}
      onSubmit={submit}
      aria-label="Agregar a la colección"
      className="order-first flex scroll-mt-4 flex-col gap-4 self-start rounded-lg border border-brass/40 bg-surface p-4 lg:order-2 lg:sticky lg:top-4"
    >
      <div className="flex gap-3">
        {card.imageSmall && (
          <Image src={card.imageSmall} alt="" width={73} height={102} className="h-auto w-[73px] rounded" />
        )}
        <div>
          <p className="font-display text-lg leading-tight">{card.name}</p>
          <p className="text-sm text-muted">
            {card.setName} #{card.collectorNumber}
          </p>
          <p className="text-sm text-muted">
            Precio: {formatUsd(price)}
            {language !== "en" && price ? " (ref. inglés)" : ""}
          </p>
        </div>
      </div>

      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-sm font-medium text-muted">Acabado</legend>
        <div className="flex flex-wrap gap-2">
          {card.finishes.map((f) => (
            <label
              key={f}
              className={`flex min-h-11 cursor-pointer items-center rounded-md border px-3 ${
                finish === f ? "border-brass bg-raised" : "border-line"
              }`}
            >
              <input
                type="radio"
                name="finish"
                value={f}
                checked={finish === f}
                onChange={() => setFinish(f as Finish)}
                className="sr-only"
              />
              {FINISH_LABEL[f] ?? f}
            </label>
          ))}
        </div>
        {card.finishes.length === 1 && (
          <p className="text-sm text-muted">
            Esta edición solo existe en {(FINISH_LABEL[card.finishes[0]] ?? card.finishes[0]).toLowerCase()}. Si tu
            copia es de otro acabado, elige otra edición de la lista (las foil suelen tener otro número).
          </p>
        )}
      </fieldset>

      <Field label="Estado">
        <select
          value={condition}
          onChange={(e) => setCondition(e.target.value as Condition)}
          className={inputClass}
        >
          {CONDITIONS.map((c) => (
            <option key={c} value={c}>
              {CONDITION_LABEL[c]}
            </option>
          ))}
        </select>
      </Field>

      <Field
        label="Idioma"
        hint={language !== "en" ? "Scryfall no publica precios en otros idiomas: se usa el de inglés como referencia." : undefined}
      >
        <select
          value={language}
          onChange={(e) => onLanguageChange(e.target.value as Language)}
          className={inputClass}
        >
          {LANGUAGES.map((l) => (
            <option key={l} value={l}>
              {LANGUAGE_LABEL[l]}
            </option>
          ))}
        </select>
      </Field>

      <Field label="Copias" error={error ?? undefined}>
        <div className="flex gap-2">
          <button
            type="button"
            aria-label="Una copia menos"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            className="size-11 shrink-0 rounded-md border border-line text-xl hover:bg-raised"
          >
            −
          </button>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={999}
            value={qtyText}
            onChange={(e) => setQtyText(e.target.value)}
            onBlur={() => setQtyText(String(quantity))}
            className={`${inputClass} text-center`}
          />
          <button
            type="button"
            aria-label="Una copia más"
            onClick={() => setQuantity((q) => Math.min(999, q + 1))}
            className="size-11 shrink-0 rounded-md border border-line text-xl hover:bg-raised"
          >
            +
          </button>
        </div>
      </Field>

      <Button type="submit" disabled={pending}>
        {pending ? "Agregando…" : `Agregar ${quantity === 1 ? "1 copia" : `${quantity} copias`}`}
      </Button>
    </form>
  );
}

/** "Normal y foil", "Solo foil", etc. */
function finishSummary(finishes: string[]): string {
  const names = finishes.map((f) => (FINISH_LABEL[f] ?? f).toLowerCase());
  if (names.length === 1) return `Solo ${names[0]}`;
  const text = `${names.slice(0, -1).join(", ")} y ${names.at(-1)}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}
