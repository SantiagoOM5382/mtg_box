import Link from "next/link";
import type { DeckFormat } from "@/db/schema";
import { FORMAT_LABEL } from "@/lib/deck-rules";
import { Avatar } from "./Avatar";

export type PlayerCardData = {
  handle: string;
  name: string;
  formats: DeckFormat[];
  cards: number;
  avatarUrl: string | null;
};

/** Tarjeta de un gabinete público: franja con el arte del avatar desenfocado y el avatar encima. */
export function PlayerCard({ player }: { player: PlayerCardData }) {
  return (
    <Link
      href={`/u/${player.handle}`}
      className="group flex h-full flex-col overflow-hidden rounded-xl border border-line bg-surface/60 transition-[border-color,box-shadow] hover:border-brass/60 hover:shadow-card-lift"
    >
      <span aria-hidden="true" className="relative block h-20 overflow-hidden bg-felt-deep bg-lamp">
        {player.avatarUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- recorte de Scryfall como fondo desenfocado
          <img
            src={player.avatarUrl}
            alt=""
            loading="lazy"
            className="absolute inset-0 size-full scale-110 object-cover opacity-80 blur-sm"
          />
        )}
        <span className="absolute inset-0 bg-gradient-to-b from-transparent to-surface/80" />
      </span>
      <span className="-mt-9 flex flex-1 flex-col gap-2 px-4 pb-4">
        <Avatar url={player.avatarUrl} name={player.name} size="lg" className="ring-offset-2 ring-offset-surface" />
        <span className="flex min-w-0 flex-col">
          <span className="truncate font-display text-xl leading-tight">{player.name}</span>
          <span className="truncate text-sm text-brass">@{player.handle}</span>
        </span>
        <span className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
          {player.formats.map((f) => (
            <span key={f} className="rounded-full bg-raised/70 px-2 py-0.5 text-xs ring-1 ring-line">
              {FORMAT_LABEL[f]}
            </span>
          ))}
          <span className="tabular ml-auto text-sm text-muted">
            {player.cards === 1 ? "1 carta" : `${player.cards.toLocaleString("es-CO")} cartas`}
          </span>
        </span>
      </span>
    </Link>
  );
}
