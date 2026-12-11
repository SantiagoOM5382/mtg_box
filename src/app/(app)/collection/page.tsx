import Link from "next/link";
import { requireUserId } from "@/auth";
import { CardTile } from "@/components/CardTile";
import { FilterBar } from "@/components/FilterBar";
import { collectionSummary, listCollection, listUserSets } from "@/lib/collection";
import { allocationsByEntry } from "@/lib/decks";
import { parseFilters } from "@/lib/filters";
import { formatUsd } from "@/lib/format";

export const metadata = { title: "Mi colección — Gabinete" };

export default async function CollectionPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const userId = await requireUserId();
  const filters = parseFilters(await searchParams);
  const [rows, summary, sets, allocations] = await Promise.all([
    listCollection(userId, filters),
    collectionSummary(userId),
    listUserSets(userId),
    allocationsByEntry(userId),
  ]);

  if (summary.total === 0) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-20 text-center">
        <h1 className="font-display text-3xl font-medium">Tu gabinete está vacío</h1>
        <p className="text-muted">
          Busca una carta por su nombre, elige la edición que tienes y cuántas copias.
        </p>
        <Link
          href="/add"
          className="inline-flex min-h-11 items-center rounded-md bg-brass px-5 font-medium text-brass-ink hover:bg-brass-strong"
        >
          Agregar mi primera carta
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-3">
        <h1 className="font-display text-3xl font-medium">Mi colección</h1>
        <dl className="flex flex-wrap gap-x-8 gap-y-1" aria-label="Resumen">
          <Stat label={summary.total === 1 ? "carta" : "cartas"} value={summary.total.toLocaleString("es-CO")} />
          <Stat label={summary.distinct === 1 ? "distinta" : "distintas"} value={summary.distinct.toLocaleString("es-CO")} />
          <Stat label="valor estimado" value={formatUsd(summary.valueUsd)} />
        </dl>
        <a
          href="/api/export"
          download
          className="inline-flex min-h-11 items-center gap-2 rounded-md border border-line px-4 font-medium hover:border-brass/60 hover:bg-raised"
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 fill-current text-brass">
            <path d="M10 2a1 1 0 0 1 1 1v7.59l2.3-2.3a1 1 0 1 1 1.4 1.42l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 1 1 1.4-1.42L9 10.6V3a1 1 0 0 1 1-1ZM4 15a1 1 0 0 1 1 1v1h10v-1a1 1 0 1 1 2 0v2a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-2a1 1 0 0 1 1-1Z" />
          </svg>
          Exportar a Excel
        </a>
      </div>

      <FilterBar sets={sets} />

      {filters.set && (
        <Link
          href={`/sets/${filters.set}?show=missing`}
          className="self-start text-brass underline-offset-4 hover:underline"
        >
          Ver las que me faltan de {sets.find((s) => s.code === filters.set)?.name ?? filters.set.toUpperCase()}
        </Link>
      )}

      {rows.length === 0 ? (
        <p className="py-16 text-center text-muted">
          Ninguna carta coincide con estos filtros.{" "}
          <Link href="/collection" className="text-brass underline-offset-4 hover:underline">
            Ver toda la colección
          </Link>
        </p>
      ) : (
        <>
          <p className="text-sm text-muted" aria-live="polite">
            {rows.length === 1 ? "1 entrada" : `${rows.length.toLocaleString("es-CO")} entradas`}
          </p>
          <ul className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {rows.map((row) => (
              <CardTile key={row.id} row={row} decks={allocations.get(row.id)?.decks} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-row-reverse items-baseline justify-end gap-2">
      <dt className="text-muted">{label}</dt>
      <dd className="font-display text-2xl font-bold text-brass">{value}</dd>
    </div>
  );
}
