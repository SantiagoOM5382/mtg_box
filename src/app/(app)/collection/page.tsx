import Link from "next/link";
import { requireUserId } from "@/auth";
import { CardTile } from "@/components/CardTile";
import { FilterBar } from "@/components/FilterBar";
import { Pager } from "@/components/Pager";
import { IconDownload, IconPlus } from "@/components/icons";
import { buttonClass } from "@/components/ui";
import { CardGallery } from "@/components/viewer/CardGallery";
import { collectionSummary, listCollectionPage, listUserSets } from "@/lib/collection";
import { allocationsByEntry } from "@/lib/decks";
import { parseFilters } from "@/lib/filters";
import { parsePage } from "@/lib/pagination";
import { formatUsd } from "@/lib/format";
import { fromCollectionRow } from "@/lib/viewer-items";

export const metadata = { title: "Mi colección — Gabinete" };

export default async function CollectionPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const userId = await requireUserId();
  const sp = await searchParams;
  const filters = parseFilters(sp);
  const [{ rows, total, page, pages }, summary, sets, allocations] = await Promise.all([
    listCollectionPage(userId, filters, parsePage(sp.page)),
    collectionSummary(userId),
    listUserSets(userId),
    allocationsByEntry(userId),
  ]);

  if (summary.total === 0) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-5 py-16 text-center">
        <div aria-hidden="true" className="relative mb-4 h-44 w-56">
          {[-14, 0, 14].map((deg, i) => (
            <span
              key={deg}
              className="absolute left-1/2 top-0 aspect-[63/88] w-28 rounded-[4.75%/3.4%] border border-dashed border-brass/40 bg-surface/60 shadow-card"
              style={{ transform: `translateX(-50%) rotate(${deg}deg)`, transformOrigin: "50% 120%", zIndex: i }}
            />
          ))}
        </div>
        <h1 className="font-display text-3xl font-medium">Tu gabinete está vacío</h1>
        <p className="text-muted">Busca una carta por su nombre, elige la edición que tienes y cuántas copias.</p>
        <Link href="/add" className={buttonClass("primary")}>
          <IconPlus className="size-5" />
          Agregar mi primera carta
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-4xl font-medium leading-none">Mi colección</h1>
          <dl className="flex flex-wrap items-baseline gap-x-6 gap-y-1" aria-label="Resumen">
            <Stat label={summary.total === 1 ? "carta" : "cartas"} value={summary.total.toLocaleString("es-CO")} />
            <Stat label={summary.distinct === 1 ? "distinta" : "distintas"} value={summary.distinct.toLocaleString("es-CO")} />
            <Stat label="valor estimado" value={formatUsd(summary.valueUsd)} />
          </dl>
        </div>
        <a href="/api/export" download className={buttonClass("quiet", "sm")}>
          <IconDownload className="size-4 text-brass" />
          Exportar a Excel
        </a>
      </header>

      <FilterBar sets={sets} />

      {filters.set && (
        <Link href={`/sets/${filters.set}?show=missing`} className="self-start text-brass underline-offset-4 hover:underline">
          Ver las que me faltan de {sets.find((s) => s.code === filters.set)?.name ?? filters.set.toUpperCase()}
        </Link>
      )}

      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <p className="font-display text-xl">Ninguna carta coincide con estos filtros.</p>
          <Link href="/collection" className={buttonClass("quiet", "sm")}>
            Ver toda la colección
          </Link>
        </div>
      ) : (
        <>
          <p className="-mb-2 text-sm text-muted" aria-live="polite">
            {total === 1 ? "1 entrada" : `${total.toLocaleString("es-CO")} entradas`}
            {pages > 1 && ` · página ${page} de ${pages}`}
          </p>
          <CardGallery items={rows.map((r) => fromCollectionRow(r, allocations.get(r.id)?.decks))}>
            <ul
              aria-label="Cartas"
              className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6"
            >
              {rows.map((row) => (
                <CardTile key={row.id} row={row} decks={allocations.get(row.id)?.decks} />
              ))}
            </ul>
          </CardGallery>
          <Pager page={page} pages={pages} path="/collection" params={sp} />
        </>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-row-reverse items-baseline justify-end gap-1.5">
      <dt className="text-muted">{label}</dt>
      <dd className="tabular font-display text-2xl font-bold text-brass">{value}</dd>
    </div>
  );
}
