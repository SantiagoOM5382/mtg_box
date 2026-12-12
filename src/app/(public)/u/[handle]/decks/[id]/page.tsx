import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CardImage } from "@/components/CardImage";
import { DeckStats } from "@/components/DeckStats";
import { IconChevronLeft } from "@/components/icons";
import { artCrop } from "@/lib/contact";
import { CardGallery } from "@/components/viewer/CardGallery";
import { ViewerTrigger } from "@/components/viewer/ViewerTrigger";
import type { DeckZone } from "@/db/schema";
import { groupByType, inDisplayOrder } from "@/lib/deck-groups";
import { FORMAT_LABEL, ZONE_LABEL } from "@/lib/deck-rules";
import { FINISH_LABEL } from "@/lib/format";
import { getPublicDeck } from "@/lib/public";
import { isUuid } from "@/lib/routes";
import { fromDeckCard } from "@/lib/viewer-items";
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

  const coverSource = deck.cards.find((c) => c.zone === "commander") ?? deck.cards.find((c) => c.zone === "main");
  const cover = coverSource?.imageNormal ? artCrop(coverSource.imageNormal) : null;

  return (
    <CardGallery items={inDisplayOrder(deck.cards, zones).map((c) => fromDeckCard(c.key, c, p.showPrices))}>
    <div className="flex flex-col gap-6">
      <Link
        href={`/u/${p.handle}?tab=mazos`}
        className="-ml-2 inline-flex min-h-11 items-center gap-1 self-start rounded-md px-2 text-sm text-muted hover:text-ink"
      >
        <IconChevronLeft className="size-4" />
        Mazos de {p.name}
      </Link>
      <header className="relative overflow-hidden rounded-2xl border border-line bg-felt-deep">
        {cover && (
          <Image src={cover} alt="" fill priority sizes="(min-width: 1280px) 1216px, 100vw" className="object-cover object-[50%_30%]" />
        )}
        <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-felt-night via-felt-night/80 to-felt-night/30" />
        <div className="relative flex flex-col gap-2 p-5 sm:p-7">
          <h1 className="font-display text-4xl font-medium leading-tight drop-shadow sm:text-5xl">{deck.name}</h1>
          <p className="text-ink/80">
            {FORMAT_LABEL[deck.format]},{" "}
            {deck.format === "commander"
              ? `${counts.commander + counts.main} cartas`
              : `${counts.main} en el principal y ${counts.side} en el banquillo`}
            {", de "}
            <Link href={`/u/${p.handle}`} className="text-brass underline-offset-4 hover:underline">
              {p.name}
            </Link>
          </p>
        </div>
      </header>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
      <div className="flex flex-col gap-8">
        {zones.map((z) => {
          const list = deck.cards.filter((c) => c.zone === z);
          if (!list.length) return null;
          return (
            <section key={z} aria-labelledby={`zona-${z}`} className="flex flex-col gap-2">
              <h2 id={`zona-${z}`} className="flex items-baseline gap-3 border-b border-line pb-2 font-display text-2xl font-medium">
                {ZONE_LABEL[z]} <span className="tabular text-base text-muted">{counts[z]}</span>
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
                        <ViewerTrigger
                          itemKey={c.key}
                          label={c.printedName ?? c.name}
                          className={`shrink-0 ${z === "commander" ? "w-24" : "w-10"}`}
                        >
                          <CardImage
                            src={z === "commander" ? c.imageNormal : c.imageSmall}
                            alt={c.printedName ?? c.name}
                            name={c.name}
                            foil={c.finish !== "nonfoil"}
                            sizes={z === "commander" ? "96px" : "40px"}
                          />
                        </ViewerTrigger>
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
      <DeckStats id="curva" cards={deck.cards.filter((c) => c.zone !== "side")} />
      </div>
    </div>
    </CardGallery>
  );
}
