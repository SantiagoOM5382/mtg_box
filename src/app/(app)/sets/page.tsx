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
        <h1 className="font-display text-3xl font-medium">Expansiones</h1>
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
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {sets.map((s) => (
            <li key={s.code}>
              <Link
                href={`/sets/${s.code}`}
                className="flex min-h-16 items-center gap-4 rounded-lg border border-line bg-surface/60 px-4 py-3 hover:border-brass/60 hover:bg-surface"
              >
                <SetIcon code={s.code} className="size-8 text-brass" />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-display text-lg leading-tight">{s.name}</span>
                  <span className="text-sm text-muted">
                    {s.code.toUpperCase()}, {s.distinct === 1 ? "1 carta distinta" : `${s.distinct} cartas distintas`}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
