import Image from "next/image";
import Link from "next/link";
import type { DeckFormat } from "@/db/schema";
import { FORMAT_LABEL } from "@/lib/deck-rules";
import type { ColorFilter } from "@/lib/filters";
import { ManaPip } from "./ManaPip";

export type DeckCoverData = {
  name: string;
  format: DeckFormat;
  commander: number;
  main: number;
  side: number;
  coverArt: string | null;
  colors: string[];
};

/** Portada 5:3 de un mazo: el arte de su comandante (o de una carta) bajo un velo, nombre, formato y colores. */
export function DeckCover({ deck: d, href }: { deck: DeckCoverData; href: string }) {
  const commander = d.format === "commander";
  const total = commander ? d.commander + d.main : d.main;
  const goal = commander ? 100 : 60;
  const over = commander && total > goal;
  return (
    <Link
      href={href}
      className="group relative flex aspect-[5/3] flex-col justify-end overflow-hidden rounded-xl border border-line bg-felt-deep shadow-card transition-[border-color,box-shadow] hover:border-brass/60 hover:shadow-card-lift"
    >
      {d.coverArt ? (
        <Image
          src={d.coverArt}
          alt=""
          fill
          loading="eager"
          sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw"
          className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transition-none"
        />
      ) : (
        <span
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center bg-lamp font-display text-7xl text-brass/25"
        >
          {d.name.trim().charAt(0).toUpperCase()}
        </span>
      )}
      <span
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-felt-night via-felt-night/55 to-transparent"
      />
      <span className="relative flex flex-col gap-2 p-4">
        <span className="flex items-end justify-between gap-3">
          <span className="truncate font-display text-2xl leading-tight text-ink drop-shadow">
            {d.name}
          </span>
          {d.colors.length > 0 && (
            <span className="flex shrink-0 gap-0.5" aria-label={`Colores: ${d.colors.join(", ")}`}>
              {d.colors.map((c) => (
                <ManaPip key={c} color={c as ColorFilter} className="size-5" />
              ))}
            </span>
          )}
        </span>
        <span className="flex items-center gap-3 text-sm text-ink/80">
          <span>{FORMAT_LABEL[d.format]}</span>
          <span className={`tabular ${over ? "text-danger" : ""}`}>
            {total}/{goal}
          </span>
          {!commander && d.side > 0 && <span>+ {d.side} en banquillo</span>}
        </span>
        <span className="h-1 overflow-hidden rounded-full bg-ink/15" aria-hidden="true">
          <span
            className={`block h-full rounded-full ${over ? "bg-danger" : "bg-brass"}`}
            style={{ width: `${Math.min(100, (total / goal) * 100)}%` }}
          />
        </span>
      </span>
    </Link>
  );
}
