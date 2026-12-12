import Link from "next/link";
import { requireUserId } from "@/auth";
import { SetIcon } from "@/components/SetIcon";
import { setsSummary } from "@/lib/collection";

export const metadata = { title: "Expansiones — Gabinete" };

export default async function SetsPage() {
  const userId = await requireUserId();
  const sets = await setsSummary(userId);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-4xl font-medium">Expansiones</h1>
        <p className="text-muted">Elige una para ver qué cartas tienes y cuáles te faltan.</p>
      </div>

      {sets.length === 0 ? (
        <p className="py-12 text-muted">
          Aún no tienes cartas.{" "}
          <Link href="/add" className="text-brass underline-offset-4 hover:underline">
            Agrega la primera
          </Link>{" "}
          y aquí verás sus expansiones.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {[...sets]
            .sort((a, b) => b.distinct - a.distinct || a.name.localeCompare(b.name))
            .map((s) => (
              <li key={s.code}>
                <Link
                  href={`/sets/${s.code}`}
                  className="group flex min-h-20 items-center gap-4 rounded-xl border border-line bg-surface/60 px-4 py-3 transition-colors hover:border-brass/60 hover:bg-surface"
                >
                  <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-felt-deep ring-1 ring-line transition-colors group-hover:ring-brass/50">
                    <SetIcon code={s.code} className="size-9 text-brass" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-display text-lg leading-tight">{s.name}</span>
                    <span className="text-sm text-muted">
                      {s.code.toUpperCase()}
                      {s.released ? `, ${s.released.slice(0, 4)}` : ""}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end leading-tight">
                    <span className="tabular font-display text-2xl text-ink">{s.distinct}</span>
                    <span className="text-xs text-muted">{s.distinct === 1 ? "carta distinta" : "cartas distintas"}</span>
                  </span>
                </Link>
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}
