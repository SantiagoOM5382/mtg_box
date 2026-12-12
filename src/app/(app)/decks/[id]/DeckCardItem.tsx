"use client";

import { useOptimistic, useState, useTransition } from "react";
import { CardImage } from "@/components/CardImage";
import { ViewerTrigger } from "@/components/viewer/ViewerTrigger";
import type { DeckZone } from "@/db/schema";
import { ZONE_LABEL } from "@/lib/deck-rules";
import { FINISH_LABEL } from "@/lib/format";
import { changeDeckCardAction, moveDeckCardAction, type DeckActionResult } from "../actions";

export type DeckItem = {
  entryId: string;
  scryfallId: string;
  zone: DeckZone;
  quantity: number;
  name: string;
  printedName: string | null;
  setCode: string;
  collectorNumber: string;
  finish: string;
  language: string;
  imageSmall: string | null;
  imageNormal: string | null;
};

export function DeckCardItem({ deckId, card, zones }: { deckId: string; card: DeckItem; zones: DeckZone[] }) {
  const [pending, startTransition] = useTransition();
  const [qty, setQty] = useOptimistic(card.quantity);
  const [error, setError] = useState<string | null>(null);
  const [peek, setPeek] = useState(false);

  function run(optimistic: number, action: () => Promise<DeckActionResult>) {
    setError(null);
    startTransition(async () => {
      setQty(optimistic);
      try {
        const r = await action();
        if (!r.ok) setError(r.error);
      } catch {
        setError("No se pudo guardar. Intenta de nuevo.");
      }
    });
  }

  const label = card.printedName ?? card.name;
  if (qty === 0) return null;

  return (
    <li className="relative flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5" aria-busy={pending || undefined}>
      <span
        className="w-10 shrink-0"
        onPointerEnter={(e) => e.pointerType === "mouse" && setPeek(true)}
        onPointerLeave={() => setPeek(false)}
      >
        <ViewerTrigger itemKey={`${card.entryId}-${card.zone}`} label={label}>
          <CardImage
            src={card.imageSmall}
            alt={label}
            name={label}
            foil={card.finish !== "nonfoil"}
            sizes="40px"
            className="shadow-none"
          />
        </ViewerTrigger>
      </span>
      {/* Vista flotante: solo con mouse y mientras el puntero está sobre la miniatura (no se descarga antes). */}
      {peek && card.imageNormal && (
        <span aria-hidden="true" className="pointer-events-none absolute left-14 top-1/2 z-30 w-56 -translate-y-1/2">
          <CardImage
            src={card.imageNormal}
            alt=""
            name={label}
            foil={card.finish !== "nonfoil"}
            sizes="224px"
            priority
            className="shadow-float"
          />
        </span>
      )}
      <span className="font-display text-lg font-bold text-brass tabular-nums" aria-label={`${qty} copias`}>
        {qty}
      </span>
      <span className="flex min-w-0 flex-1 basis-40 flex-col">
        <span className="truncate leading-tight">{label}</span>
        <span className="truncate text-sm text-muted">
          {card.setCode.toUpperCase()} #{card.collectorNumber}
          {card.finish !== "nonfoil" && <span className="text-brass">, {FINISH_LABEL[card.finish]}</span>}
          {card.language !== "en" && `, ${card.language.toUpperCase()}`}
        </span>
      </span>
      <span className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => run(qty - 1, () => changeDeckCardAction(deckId, card.entryId, card.zone, -1))}
          aria-label={`Quitar una copia de ${label} del mazo`}
          className="size-11 rounded-md text-xl text-muted hover:bg-raised hover:text-ink"
        >
          −
        </button>
        <button
          type="button"
          onClick={() => run(qty + 1, () => changeDeckCardAction(deckId, card.entryId, card.zone, 1))}
          aria-label={`Poner otra copia de ${label} en el mazo`}
          className="size-11 rounded-md text-xl text-muted hover:bg-raised hover:text-ink"
        >
          +
        </button>
        <select
          value={card.zone}
          onChange={(e) =>
            run(0, () => moveDeckCardAction(deckId, card.entryId, card.zone, e.target.value))
          }
          aria-label={`Zona de ${label}`}
          className="min-h-11 rounded-md border border-line bg-felt-deep px-2 text-sm"
        >
          {zones.map((z) => (
            <option key={z} value={z}>
              {ZONE_LABEL[z]}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => run(0, () => changeDeckCardAction(deckId, card.entryId, card.zone, -qty))}
          aria-label={`Sacar ${label} del mazo`}
          className="min-h-11 rounded-md px-2 text-sm text-muted hover:bg-raised hover:text-danger"
        >
          Sacar
        </button>
      </span>
      {error && (
        <p role="alert" className="w-full text-sm text-danger">
          {error}
        </p>
      )}
    </li>
  );
}
