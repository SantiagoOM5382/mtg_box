import Link from "next/link";
import { IconSearch } from "@/components/icons";
import { PlayerCard } from "@/components/PlayerCard";
import { buttonClass, inputClass } from "@/components/ui";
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
        <h1 className="font-display text-4xl font-medium">Jugadores</h1>
        <p className="text-muted">Gabinetes que sus dueños hicieron públicos. Mira qué juegan y qué cambian.</p>
      </div>

      <form action="/jugadores" className="flex max-w-lg gap-2" role="search">
        <label htmlFor="q" className="sr-only">
          Buscar por nombre o apodo
        </label>
        <span className="relative flex-1">
          <IconSearch className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted" />
          <input
            id="q"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Buscar por nombre o apodo"
            className={`${inputClass} pl-11`}
          />
        </span>
        <button type="submit" className={buttonClass("quiet")}>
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
        <ul aria-label="Jugadores" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {players.map((pl) => (
            <li key={pl.handle}>
              <PlayerCard player={pl} />
            </li>
          ))}
        </ul>
      )}

      {hasMore && (
        <Link
          href={`/jugadores?${new URLSearchParams({ ...(q ? { q } : {}), page: String(page + 1) })}`}
          className={`${buttonClass("quiet")} self-center`}
        >
          Ver más
        </Link>
      )}
    </div>
  );
}
