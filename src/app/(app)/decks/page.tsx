import { requireUserId } from "@/auth";
import { DeckCover } from "@/components/DeckCover";
import { listDecks } from "@/lib/decks";
import { NewDeckForm } from "./NewDeckForm";

export const metadata = { title: "Mazos — Gabinete" };

export default async function DecksPage() {
  const userId = await requireUserId();
  const decks = await listDecks(userId);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-4xl font-medium">Mazos</h1>
        <p className="text-muted">
          Arma mazos con las cartas que tienes. Una copia solo puede estar en un mazo a la vez.
        </p>
      </div>

      {decks.length === 0 && (
        <p className="text-muted">Aún no tienes mazos. Ponle nombre al primero y elige su formato.</p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <ul aria-label="Mazos" className="contents">
          {decks.map((d) => {
            return (
              <li key={d.id}>
                <DeckCover deck={d} href={`/decks/${d.id}`} />
              </li>
            );
          })}
        </ul>
        <NewDeckForm suggestedName={`Mazo ${decks.length + 1}`} />
      </div>
    </div>
  );
}
