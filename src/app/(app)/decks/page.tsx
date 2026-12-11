import Image from "next/image";
import Link from "next/link";
import { requireUserId } from "@/auth";
import { FORMAT_LABEL } from "@/lib/deck-rules";
import { listDecks } from "@/lib/decks";
import { NewDeckForm } from "./NewDeckForm";

export const metadata = { title: "Mazos — Gabinete" };

export default async function DecksPage() {
  const userId = await requireUserId();
  const decks = await listDecks(userId);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-3xl font-medium">Mazos</h1>
        <p className="text-muted">
          Arma mazos con las cartas que tienes. Una copia solo puede estar en un mazo a la vez.
        </p>
      </div>

      <NewDeckForm suggestedName={`Mazo ${decks.length + 1}`} />

      {decks.length === 0 ? (
        <p className="py-8 text-muted">Aún no tienes mazos. Ponle nombre al primero y elige su formato.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {decks.map((d) => {
            const commander = d.format === "commander";
            const total = commander ? d.commander + d.main : d.main;
            const goal = commander ? 100 : 60;
            return (
              <li key={d.id}>
                <Link
                  href={`/decks/${d.id}`}
                  className="flex items-center gap-4 rounded-lg border border-line bg-surface/60 p-3 hover:border-brass/60 hover:bg-surface"
                >
                  {d.commanderImage ? (
                    <Image
                      src={d.commanderImage}
                      alt=""
                      width={146}
                      height={204}
                      className="aspect-[488/680] w-14 shrink-0 rounded-[4.5%] object-cover shadow-[0_3px_8px_rgb(0_0_0/0.45)]"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="flex aspect-[488/680] w-14 shrink-0 items-center justify-center rounded-[4.5%] border border-line bg-felt-deep font-display text-2xl text-brass/70"
                    >
                      {d.name.trim().charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="truncate font-display text-lg leading-tight">{d.name}</span>
                    <span className="text-sm text-muted">
                      {FORMAT_LABEL[d.format]}, {total}/{goal}
                      {!commander && d.side > 0 ? ` + ${d.side} en banquillo` : ""}
                    </span>
                    <span className="h-1 overflow-hidden rounded-full bg-felt-deep" aria-hidden="true">
                      <span
                        className={`block h-full rounded-full ${total > goal && commander ? "bg-danger" : "bg-brass"}`}
                        style={{ width: `${Math.min(100, (total / goal) * 100)}%` }}
                      />
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
