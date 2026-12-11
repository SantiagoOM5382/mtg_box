"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import type { DeckZone } from "@/db/schema";
import { ZONE_LABEL } from "@/lib/deck-rules";
import { FINISH_LABEL } from "@/lib/format";
import { addToDeckAction, searchAvailableAction } from "../actions";

type Result = Awaited<ReturnType<typeof searchAvailableAction>>[number];

export function AddFromCollection({ deckId, zones }: { deckId: string; zones: DeckZone[] }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Result[] | null>(null);
  const [message, setMessage] = useState<{ entryId: string; text: string; error: boolean } | null>(null);
  const [pending, startTransition] = useTransition();
  const latest = useRef(0);
  const inputId = useId();

  function search(term: string) {
    const ticket = ++latest.current;
    searchAvailableAction(term)
      .then((r) => {
        if (ticket === latest.current) setResults(r);
      })
      .catch(() => {
        if (ticket === latest.current) setResults([]);
      });
  }

  useEffect(() => {
    const t = setTimeout(() => search(q), q ? 250 : 0);
    return () => clearTimeout(t);
  }, [q]);

  function add(r: Result, zone: DeckZone) {
    setMessage(null);
    startTransition(async () => {
      try {
        const res = await addToDeckAction(deckId, r.entryId, zone, 1);
        setMessage(
          res.ok
            ? { entryId: r.entryId, text: `Pusiste 1 en ${ZONE_LABEL[zone].toLowerCase()}.`, error: false }
            : { entryId: r.entryId, text: res.error, error: true },
        );
      } catch {
        setMessage({ entryId: r.entryId, text: "No se pudo guardar. Intenta de nuevo.", error: true });
      }
      search(q);
    });
  }

  return (
    <section aria-labelledby={`${inputId}-h`} className="flex flex-col gap-3 rounded-lg border border-line bg-surface/60 p-4">
      <h2 id={`${inputId}-h`} className="font-display text-xl font-medium">
        Agregar de mi colección
      </h2>
      <label htmlFor={inputId} className="sr-only">
        Buscar en mi colección
      </label>
      <input
        id={inputId}
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Buscar en mi colección"
        autoComplete="off"
        className="min-h-11 w-full rounded-md border border-line bg-felt-deep px-3 text-ink placeholder:text-muted/70 focus:border-brass focus:outline-none focus-visible:outline-2"
      />
      {results === null ? (
        <p className="text-sm text-muted">Cargando…</p>
      ) : results.length === 0 ? (
        <p className="text-sm text-muted">
          {q ? "No tienes cartas con ese nombre. " : "Tu colección está vacía. "}
          <Link href={`/add${q ? `?name=${encodeURIComponent(q)}` : ""}`} className="text-brass underline-offset-4 hover:underline">
            Agregar cartas
          </Link>
        </p>
      ) : (
        <ul className="flex max-h-[32rem] flex-col divide-y divide-line/60 overflow-y-auto pr-1" aria-busy={pending || undefined}>
          {results.map((r) => {
            const label = r.printedName ?? r.name;
            return (
              <li key={r.entryId} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                {r.imageSmall ? (
                  <Image
                    src={r.imageSmall}
                    alt=""
                    width={146}
                    height={204}
                    className="aspect-[488/680] w-9 shrink-0 rounded-[4.5%] object-cover"
                  />
                ) : (
                  <span aria-hidden="true" className="aspect-[488/680] w-9 shrink-0 rounded-[4.5%] bg-felt-deep" />
                )}
                <span className="flex min-w-0 flex-1 basis-32 flex-col">
                  <span className="truncate leading-tight">{label}</span>
                  <span className="truncate text-sm text-muted">
                    {r.setCode.toUpperCase()} #{r.collectorNumber}
                    {r.finish !== "nonfoil" && `, ${FINISH_LABEL[r.finish]}`}
                    {r.language !== "en" && `, ${r.language.toUpperCase()}`}
                    {", "}
                    <span className={r.free > 0 ? "text-ink" : "text-brass"}>
                      {r.free === 1 ? "1 libre" : `${r.free} libres`}
                    </span>
                    {r.free !== r.quantity && ` de ${r.quantity}`}
                  </span>
                </span>
                <span className="flex gap-1">
                  {zones.map((z) => (
                    <button
                      key={z}
                      type="button"
                      disabled={r.free < 1 || pending}
                      onClick={() => add(r, z)}
                      aria-label={`Poner 1 ${label} en ${ZONE_LABEL[z].toLowerCase()}`}
                      className="min-h-11 rounded-md border border-line px-2.5 text-sm hover:border-brass/60 hover:bg-raised disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      + {ZONE_LABEL[z]}
                    </button>
                  ))}
                </span>
                {message?.entryId === r.entryId && (
                  <p role={message.error ? "alert" : "status"} className={`w-full text-sm ${message.error ? "text-danger" : "text-ok"}`}>
                    {message.text}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
