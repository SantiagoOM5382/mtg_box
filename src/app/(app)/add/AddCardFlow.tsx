"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { CardSearch } from "@/components/CardSearch";
import { PrintPicker } from "@/components/PrintPicker";
import type { Language } from "@/db/schema";
import { LANGUAGE_LABEL } from "@/lib/format";
import type { AddResult } from "./actions";

type Added = Extract<AddResult, { ok: true }>;

export function AddCardFlow({ initialName }: { initialName?: string }) {
  // Si llega ?name= (p. ej. desde "Agregar" en una carta que falta), se abre ya con esa carta.
  const [name, setName] = useState<string | null>(initialName ?? null);
  const [last, setLast] = useState<Added | null>(null);
  const [round, setRound] = useState(0);
  // Se recuerda el último idioma elegido para cargar varias cartas seguidas en el mismo idioma.
  const [language, setLanguage] = useState<Language>("en");
  const inputRef = useRef<HTMLInputElement>(null);

  function onAdded(r: Added) {
    setLast(r);
    setName(null);
    setRound((n) => n + 1); // reinicia el buscador
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  return (
    <div className="flex flex-col gap-6">
      <div aria-live="polite">
        {last && (
          <div
            key={`${last.entryId}-${last.quantity}`}
            className="flex animate-[rise_320ms_var(--ease-out-expo)] items-center gap-4 rounded-xl border border-ok/40 bg-ok/10 p-3 motion-reduce:animate-none"
          >
            {last.image && (
              <Image
                src={last.image}
                alt=""
                width={146}
                height={204}
                className="h-auto w-12 shrink-0 rounded-[4.75%/3.4%] shadow-card"
              />
            )}
            <div className="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-center sm:gap-4">
              <p>
                Agregaste {last.added} × {last.name} ({last.setCode.toUpperCase()}
                {last.language !== "en" ? `, ${LANGUAGE_LABEL[last.language]?.toLowerCase()}` : ""}). Ahora tienes{" "}
                <strong className="tabular text-brass">{last.quantity}</strong>.
              </p>
              <Link
                href={`/collection?carta=${encodeURIComponent(last.entryId)}`}
                className="shrink-0 text-brass underline-offset-4 hover:underline"
              >
                Ver en mi colección
              </Link>
            </div>
          </div>
        )}
      </div>
      <div className="max-w-2xl">
        <CardSearch
          key={round}
          onSelect={(n, m) => {
            setName(n);
            // Si la buscó por su nombre en español, lo más probable es que la copia sea en español.
            if (m.lang === "es") setLanguage("es");
          }}
          inputRef={inputRef}
          initialQuery={round === 0 ? initialName : undefined}
        />
      </div>
      {name && <PrintPicker
          key={name}
          name={name}
          onAdded={onAdded}
          language={language}
          onLanguageChange={setLanguage}
        />}
    </div>
  );
}
