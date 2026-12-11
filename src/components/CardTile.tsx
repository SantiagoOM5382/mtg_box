"use client";

import Image from "next/image";
import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { changeQuantityAction, removeAction, setForTradeAction } from "@/app/(app)/collection/actions";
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

  return (
    <li className="group relative flex flex-col gap-2" aria-busy={pending || undefined}>
      <div className="relative">
        {row.imageNormal ? (
          <Image
            src={row.imageNormal}
            alt={row.name}
            width={488}
            height={680}
            sizes="(min-width: 1280px) 220px, (min-width: 640px) 30vw, 45vw"
            className={`aspect-[488/680] w-full rounded-[4.5%] bg-surface object-cover shadow-[0_6px_16px_rgb(0_0_0/0.45)] ${
              foil ? "ring-1 ring-brass/60" : ""
            }`}
          />
        ) : (
          <div className="flex aspect-[488/680] w-full items-center justify-center rounded-[4.5%] bg-surface p-3 text-center font-display">
            {row.name}
          </div>
        )}
        {forTrade && (
          <span className="absolute bottom-[8%] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-felt-deep/90 px-3 py-1 text-sm font-medium text-brass ring-1 ring-brass/70">
            Para cambio
          </span>
        )}
        {/* Pestaña de latón con la cantidad: el elemento distintivo del gabinete */}
        <span
          className="absolute -right-1.5 top-[14%] rounded-l-md rounded-r-sm bg-brass px-2.5 py-1 font-display text-lg font-bold leading-none text-brass-ink shadow-[0_2px_6px_rgb(0_0_0/0.5)]"
          aria-label={`${qty} copias`}
        >
          ×{qty}
        </span>
      </div>

      <div className="flex flex-col gap-0.5 px-0.5">
        <h3 className="font-display text-base font-medium leading-tight">{row.printedName ?? row.name}</h3>
        {row.printedName && row.printedName !== row.name && (
          <p className="text-sm leading-tight text-muted">{row.name}</p>
        )}
        <p className="text-sm text-muted">
          {row.setName} <span className="whitespace-nowrap">#{row.collectorNumber}</span>
        </p>
        <p className="text-sm text-muted">
          <span className={foil ? "text-brass" : undefined}>{FINISH_LABEL[row.finish]}</span>
          {", "}
          <abbr title={CONDITION_LABEL[row.condition]} className="no-underline">
            {row.condition}
          </abbr>
          {row.language !== "en" && (
            <>
              {", "}
              <abbr title={LANGUAGE_LABEL[row.language] ?? row.language} className="no-underline">
                {row.language.toUpperCase()}
              </abbr>
            </>
          )}
          {", "}
          {formatUsd(row.unitPriceUsd)}
          {row.language !== "en" && row.unitPriceUsd ? " (ref. inglés)" : ""}
        </p>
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
            <span className={qty - inDecks > 0 ? undefined : "text-brass"}>
              {qty - inDecks === 1 ? "1 libre" : `${Math.max(0, qty - inDecks)} libres`}
            </span>
          </p>
        )}
      </div>

      <button
        type="button"
        aria-pressed={forTrade}
        onClick={toggleTrade}
        className={`mx-0.5 flex min-h-11 items-center gap-2 rounded-md px-2 text-left text-sm ${
          forTrade ? "text-brass" : "text-muted hover:text-ink"
        }`}
      >
        <span
          aria-hidden="true"
          className={`flex size-5 shrink-0 items-center justify-center rounded border ${
            forTrade ? "border-brass bg-brass text-brass-ink" : "border-line"
          }`}
        >
          {forTrade ? "✓" : ""}
        </span>
        La cambio / la vendo
      </button>
      {error && (
        <p role="alert" className="px-0.5 text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex items-center gap-1 px-0.5">
        {confirming ? (
          <>
            <span className="text-sm">
              {inDecks > 0 ? "¿Quitar todas? También salen de sus mazos." : "¿Quitar todas?"}
            </span>
            <button
              type="button"
              onClick={remove}
              className="min-h-11 rounded-md px-2 text-danger hover:bg-danger/10"
            >
              Sí, quitar
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="min-h-11 rounded-md px-2 text-muted hover:bg-raised"
            >
              No
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => change(-1)}
              aria-label={`Quitar una copia de ${row.name}`}
              className="size-11 rounded-md border border-line text-xl hover:bg-raised"
            >
              −
            </button>
            <button
              type="button"
              onClick={() => change(1)}
              aria-label={`Agregar una copia de ${row.name}`}
              className="size-11 rounded-md border border-line text-xl hover:bg-raised"
            >
              +
            </button>
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="ml-auto min-h-11 rounded-md px-2 text-sm text-muted hover:bg-raised hover:text-danger"
            >
              Quitar
            </button>
          </>
        )}
      </div>
    </li>
  );
}
