"use client";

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
      <div aria-live="polite" className="min-h-6">
        {last && (
          <p className="rounded-md border border-ok/40 bg-ok/10 px-3 py-2">
            Agregaste {last.added} × {last.name} ({last.setCode.toUpperCase()}
            {last.language !== "en" ? `, ${LANGUAGE_LABEL[last.language]?.toLowerCase()}` : ""}). Ahora tienes{" "}
            <strong className="text-brass">{last.quantity}</strong>.{" "}
            <Link href="/collection" className="text-brass underline-offset-4 hover:underline">
              Ver colección
            </Link>
          </p>
        )}
      </div>
      <div className="max-w-xl">
        <CardSearch
          key={round}
          onSelect={setName}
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
