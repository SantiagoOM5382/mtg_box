import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { inputClass } from "@/components/ui";
import { FORMAT_LABEL } from "@/lib/deck-rules";
import { listPlayers } from "@/lib/public";

export const metadata = {
  title: "Jugadores — Gabinete",
  description: "Gabinetes públicos de Magic: colecciones, mazos y cartas para cambio.",
};

export default async function PlayersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const page = Math.max(1, Number(sp.page) || 1);
  const { players, hasMore } = await listPlayers({ q, page });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-3xl font-medium">Jugadores</h1>
        <p className="text-muted">Gabinetes que sus dueños hicieron públicos. Mira qué juegan y qué cambian.</p>
      </div>

      <form action="/jugadores" className="flex max-w-md gap-2" role="search">
        <label htmlFor="q" className="sr-only">
          Buscar por nombre o apodo
        </label>
        <input id="q" name="q" type="search" defaultValue={q} placeholder="Buscar por nombre o apodo" className={inputClass} />
        <button type="submit" className="min-h-11 rounded-md border border-line px-4 hover:bg-raised">
          Buscar
        </button>
      </form>

      {players.length === 0 ? (
        <p className="py-8 text-muted">
          {q ? (
            "Nadie coincide con esa búsqueda."
          ) : (
            <>
              Todavía no hay gabinetes públicos.{" "}
              <Link href="/register" className="text-brass underline-offset-4 hover:underline">
                Crea tu cuenta
              </Link>{" "}
              y publica el tuyo.
            </>
          )}
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {players.map((pl) => (
            <li key={pl.handle}>
              <Link
                href={`/u/${pl.handle}`}
                className="flex items-center gap-4 rounded-lg border border-line bg-surface/60 p-3 hover:border-brass/60 hover:bg-surface"
              >
                <Avatar url={pl.avatarUrl} name={pl.name} size="lg" />
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate font-display text-lg leading-tight">{pl.name}</span>
                  <span className="truncate text-sm text-muted">@{pl.handle}</span>
                  <span className="text-sm text-muted">
                    {pl.formats.length ? `${pl.formats.map((f) => FORMAT_LABEL[f]).join(" y ")}, ` : ""}
                    {pl.cards === 1 ? "1 carta" : `${pl.cards.toLocaleString("es-CO")} cartas`}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {hasMore && (
        <Link
          href={`/jugadores?${new URLSearchParams({ ...(q ? { q } : {}), page: String(page + 1) })}`}
          className="self-center rounded-md border border-line px-5 py-2.5 hover:bg-raised"
        >
          Ver más
        </Link>
      )}
    </div>
  );
}
