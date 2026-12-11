import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { DeckZone } from "@/db/schema";
import { groupByType } from "@/lib/deck-groups";
import { FORMAT_LABEL, ZONE_LABEL } from "@/lib/deck-rules";
import { FINISH_LABEL } from "@/lib/format";
import { getPublicDeck } from "@/lib/public";
import { isUuid } from "@/lib/routes";
import { loadProfile } from "../../data";

type Props = { params: Promise<{ handle: string; id: string }> };


async function load(params: Props["params"]) {
  const { handle, id } = await params;
  const p = await loadProfile(handle);
  if (!p || !isUuid(id)) return null;
  const deck = await getPublicDeck(p, id);
  return deck ? { p, deck } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await load(params);
  if (!r) return { title: "Gabinete" };
  const cmd = r.deck.cards.find((c) => c.zone === "commander");
  return {
    title: `${r.deck.name}, de ${r.p.name} — Gabinete`,
    openGraph: { title: `${r.deck.name}, de ${r.p.name}`, images: cmd?.imageNormal ? [cmd.imageNormal] : [] },
  };
}

export default async function PublicDeckPage({ params }: Props) {
  const r = await load(params);
  if (!r) notFound();
  const { p, deck } = r;
  const zones: DeckZone[] = deck.format === "commander" ? ["commander", "main"] : ["main", "side"];
  const counts: Record<DeckZone, number> = { commander: 0, main: 0, side: 0 };
  for (const c of deck.cards) counts[c.zone] += c.quantity;

  return (
    <div className="flex flex-col gap-6">
      <Link
        href={`/u/${p.handle}?tab=mazos`}
        className="self-start text-sm text-muted underline-offset-4 hover:text-ink hover:underline"
      >
        Mazos de {p.name}
      </Link>
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-3xl font-medium">{deck.name}</h1>
        <p className="text-muted">
          {FORMAT_LABEL[deck.format]},{" "}
          {deck.format === "commander"
            ? `${counts.commander + counts.main} cartas`
            : `${counts.main} en el principal y ${counts.side} en el banquillo`}
        </p>
      </div>
      <div className="grid gap-8 lg:grid-cols-2">
        {zones.map((z) => {
          const list = deck.cards.filter((c) => c.zone === z);
          if (!list.length) return null;
          return (
            <section key={z} aria-labelledby={`zona-${z}`} className="flex flex-col gap-2">
              <h2 id={`zona-${z}`} className="flex items-baseline gap-3 border-b border-line pb-1 font-display text-xl font-medium">
                {ZONE_LABEL[z]} <span className="text-base text-muted">{counts[z]}</span>
              </h2>
              {(z === "commander" ? [["", list] as const] : groupByType(list)).map(([label, cs]) => (
                <div key={label}>
                  {label && (
                    <h3 className="text-sm font-medium text-muted">
                      {label} ({cs.reduce((n, c) => n + c.quantity, 0)})
                    </h3>
                  )}
                  <ul className="divide-y divide-line/60">
                    {cs.map((c) => (
                      <li key={c.key} className="flex items-center gap-3 py-1.5">
                        {c.imageSmall ? (
                          <Image
                            src={c.imageSmall}
                            alt=""
                            width={146}
                            height={204}
                            className={`aspect-[488/680] shrink-0 rounded-[4.5%] object-cover ${z === "commander" ? "w-24" : "w-10"}`}
                          />
                        ) : (
                          <span aria-hidden="true" className="aspect-[488/680] w-10 shrink-0 rounded-[4.5%] bg-surface" />
                        )}
                        <span className="font-display text-lg font-bold text-brass tabular-nums">{c.quantity}</span>
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate leading-tight">{c.printedName ?? c.name}</span>
                          <span className="truncate text-sm text-muted">
                            {c.setCode.toUpperCase()} #{c.collectorNumber}
                            {c.finish !== "nonfoil" && <span className="text-brass">, {FINISH_LABEL[c.finish]}</span>}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          );
        })}
        {deck.cards.length === 0 && <p className="text-muted">Este mazo todavía está vacío.</p>}
      </div>
    </div>
  );
}
