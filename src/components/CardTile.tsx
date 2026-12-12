"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { changeQuantityAction, removeAction, setForTradeAction } from "@/app/(app)/collection/actions";
import { CardImage } from "@/components/CardImage";
import { IconPlus, IconSwap, IconTrash } from "@/components/icons";
import { SetIcon } from "@/components/SetIcon";
import { Badge, IconButton } from "@/components/ui";
import { ViewerTrigger } from "@/components/viewer/ViewerTrigger";
import type { CollectionRow } from "@/lib/collection";
import { CONDITION_LABEL, FINISH_LABEL, formatUsd, LANGUAGE_LABEL } from "@/lib/format";

type InDeck = { id: string; name: string; quantity: number };
type Props = {
  row: Omit<CollectionRow, "unitPriceUsd"> & { unitPriceUsd: string | null };
  /** Mazos donde están puestas copias de esta entrada. */
  decks?: InDeck[];
};

export function CardTile({ row, decks = [] }: Props) {
  const [pending, startTransition] = useTransition();
  const [qty, setOptimisticQty] = useOptimistic(row.quantity);
  const [confirming, setConfirming] = useState(false);
  const [forTrade, setOptimisticTrade] = useOptimistic(row.forTrade);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<{ ok: true } | { ok: false; error: string } | void>) {
    setError(null);
    try {
      const r = await action();
      if (r && !r.ok) setError(r.error);
    } catch {
      // useOptimistic vuelve solo a la cantidad real al terminar la transición.
      setError("No se pudo guardar. Intenta de nuevo.");
    }
  }

  function change(delta: 1 | -1) {
    startTransition(async () => {
      setOptimisticQty((q) => Math.max(0, q + delta));
      await run(() => changeQuantityAction(row.id, delta));
    });
  }

  function toggleTrade() {
    startTransition(async () => {
      setOptimisticTrade(!forTrade);
      await run(() => setForTradeAction(row.id, !forTrade));
    });
  }

  function remove() {
    startTransition(async () => {
      setOptimisticQty(0);
      await run(() => removeAction(row.id));
    });
  }

  const foil = row.finish !== "nonfoil";
  const inDecks = decks.reduce((n, d) => n + d.quantity, 0);
  const label = row.printedName ?? row.name;
  const free = Math.max(0, qty - inDecks);

  return (
    <li className="flex flex-col gap-2.5" aria-busy={pending || undefined}>
      <div className="relative">
        <ViewerTrigger itemKey={row.id} label={label}>
          <CardImage src={row.imageNormal} alt={label} name={row.name} foil={foil} />
        </ViewerTrigger>
        {/* Pestaña de latón con la cantidad: el elemento distintivo del gabinete */}
        <span
          className="tabular pointer-events-none absolute -right-1.5 top-[14%] rounded-l-md rounded-r-sm bg-brass px-2.5 py-1 font-display text-lg font-bold leading-none text-brass-ink shadow-[0_2px_6px_rgb(0_0_0/0.5)]"
          aria-label={`${qty} copias`}
        >
          ×{qty}
        </span>
      </div>

      <div className="flex min-w-0 flex-col gap-1 px-0.5">
        <h3 className="line-clamp-2 font-display text-[1.05rem] font-medium leading-tight">{label}</h3>
        {row.printedName && row.printedName !== row.name && (
          <p className="truncate text-sm leading-tight text-muted">{row.name}</p>
        )}
        <p className="flex items-center gap-1.5 text-sm text-muted">
          <SetIcon code={row.setCode} className="size-3.5" />
          <span className="truncate" title={row.setName}>
            {row.setCode.toUpperCase()} · #{row.collectorNumber}
          </span>
          <span className="tabular ml-auto whitespace-nowrap" title={row.language !== "en" ? "Precio de referencia en inglés" : undefined}>
            {formatUsd(row.unitPriceUsd)}
            {row.language !== "en" && row.unitPriceUsd ? " (ref. inglés)" : ""}
          </span>
        </p>
        <div className="flex flex-wrap gap-1">
          {foil && <Badge tone="brass">{FINISH_LABEL[row.finish]}</Badge>}
          <Badge title={CONDITION_LABEL[row.condition]}>{row.condition}</Badge>
          {row.language !== "en" && (
            <Badge title={LANGUAGE_LABEL[row.language] ?? row.language}>{row.language.toUpperCase()}</Badge>
          )}
          {forTrade && <Badge tone="brass">Para cambio</Badge>}
        </div>
        {decks.length > 0 && (
          <p className="text-sm text-muted">
            En{" "}
            {decks.map((d, i) => (
              <span key={d.id}>
                {i > 0 && ", "}
                <Link href={`/decks/${d.id}`} className="text-ink underline-offset-4 hover:text-brass hover:underline">
                  {d.name}
                </Link>{" "}
                ({d.quantity})
              </span>
            ))}
            {"; "}
            <span className={free > 0 ? undefined : "text-brass"}>{free === 1 ? "1 libre" : `${free} libres`}</span>
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="px-0.5 text-sm text-danger">
          {error}
        </p>
      )}
      <div className="mt-auto flex items-center gap-1 border-t border-line/50 pt-2">
        {confirming ? (
          <>
            <span className="flex-1 text-sm leading-tight">
              {inDecks > 0 ? "¿Quitar todas? También salen de sus mazos." : "¿Quitar todas?"}
            </span>
            <button type="button" onClick={remove} className="min-h-11 rounded-md px-2 text-sm text-danger hover:bg-danger/10">
              Sí, quitar
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="min-h-11 rounded-md px-2 text-sm text-muted hover:bg-raised"
            >
              No
            </button>
          </>
        ) : (
          <>
            <IconButton label={`Quitar una copia de ${row.name}`} onClick={() => change(-1)} className="border border-line">
              <span aria-hidden="true" className="text-xl leading-none">−</span>
            </IconButton>
            <IconButton label={`Agregar una copia de ${row.name}`} onClick={() => change(1)} className="border border-line">
              <IconPlus className="size-4" />
            </IconButton>
            <button
              type="button"
              aria-pressed={forTrade}
              aria-label="La cambio / la vendo"
              title="La cambio / la vendo"
              onClick={toggleTrade}
              className={`ml-auto inline-flex size-11 items-center justify-center rounded-md transition-colors ${
                forTrade ? "bg-brass/15 text-brass-strong ring-1 ring-brass/50" : "text-muted hover:bg-raised hover:text-ink"
              }`}
            >
              <IconSwap />
            </button>
            <IconButton label={`Quitar ${row.name} de la colección`} onClick={() => setConfirming(true)} className="hover:text-danger">
              <IconTrash />
            </IconButton>
          </>
        )}
      </div>
    </li>
  );
}
