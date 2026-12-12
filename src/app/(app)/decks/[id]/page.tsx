import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUserId } from "@/auth";
import type { DeckZone } from "@/db/schema";
import { ensureCardDetails } from "@/lib/backfill";
import { deckCounts, FORMAT_LABEL, validateDeck, ZONE_LABEL } from "@/lib/deck-rules";
import { getDeck } from "@/lib/decks";
import { isUuid } from "@/lib/routes";
import { groupByType, inDisplayOrder } from "@/lib/deck-groups";
import { CardImage } from "@/components/CardImage";
import { IconChevronLeft } from "@/components/icons";
import { CardGallery } from "@/components/viewer/CardGallery";
import { artCrop } from "@/lib/contact";
import { fromDeckCard } from "@/lib/viewer-items";
import { AddFromCollection } from "./AddFromCollection";
import { DeckCardItem, type DeckItem } from "./DeckCardItem";
import { DeckHeader } from "./DeckHeader";
import { DeckStats } from "@/components/DeckStats";

export const metadata = { title: "Mazo — Gabinete" };

export default async function DeckPage({ params }: { params: Promise<{ id: string }> }) {
  const userId = await requireUserId();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  let deck = await getDeck(userId, id);
  if (!deck) notFound();
  // Las cartas agregadas antes de guardar la legalidad se completan una vez desde Scryfall.
  if (deck.cards.some((c) => c.legalities == null || Object.keys(c.legalities).length === 0)) {
    const updated = await ensureCardDetails(userId).catch(() => 0);
    if (updated) deck = (await getDeck(userId, id)) ?? deck;
  }

  const commander = deck.format === "commander";
  const zones: DeckZone[] = commander ? ["commander", "main"] : ["main", "side"];
  const counts = deckCounts(deck.cards);
  const warnings = validateDeck(deck.format, deck.cards);
  const goal: Record<DeckZone, string> = commander
    ? { commander: "1–2", main: "99", side: "" }
    : { commander: "", main: "60+", side: "≤15" };
  const items = (z: DeckZone): (DeckItem & { typeLine: string })[] => deck.cards.filter((c) => c.zone === z);

  const viewerItems = inDisplayOrder(deck.cards, zones).map((c) => fromDeckCard(`${c.entryId}-${c.zone}`, c, true));

  const commanderCard = deck.cards.find((c) => c.zone === "commander");
  const coverSource = commanderCard ?? deck.cards.find((c) => c.zone === "main");
  const cover = coverSource?.imageNormal ? artCrop(coverSource.imageNormal) : null;
  const total = commander ? counts.commander + counts.main : counts.main;

  return (
    <CardGallery items={viewerItems}>
    <div className="flex flex-col gap-6">
      <Link
        href="/decks"
        className="-ml-2 inline-flex min-h-11 items-center gap-1 self-start rounded-md px-2 text-sm text-muted hover:text-ink"
      >
        <IconChevronLeft className="size-4" />
        Mazos
      </Link>

      <header className="relative overflow-hidden rounded-2xl border border-line bg-felt-deep">
        {cover && (
          <Image src={cover} alt="" fill priority sizes="(min-width: 1280px) 1216px, 100vw" className="object-cover object-[50%_30%]" />
        )}
        <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-felt-night via-felt-night/80 to-felt-night/30" />
        <div className="relative flex items-end gap-5 p-5 sm:p-7">
          {commanderCard && (
            <div className="hidden w-32 shrink-0 sm:block lg:w-40">
              <CardImage
                src={commanderCard.imageNormal ?? commanderCard.imageSmall}
                alt=""
                name={commanderCard.printedName ?? commanderCard.name}
                foil={commanderCard.finish !== "nonfoil"}
                sizes="160px"
                className="shadow-card-lift"
              />
            </div>
          )}
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            <DeckHeader id={deck.id} name={deck.name} formatLabel={FORMAT_LABEL[deck.format]} />
            <p className="text-ink/80">
              {commander ? (
                <>
                  <strong className="tabular font-display text-3xl text-brass">{total}</strong>
                  <span className="tabular">/100</span> cartas contando el comandante
                </>
              ) : (
                <>
                  <strong className="tabular font-display text-3xl text-brass">{counts.main}</strong> en el principal
                  {", "}
                  <strong className="tabular font-display text-2xl text-brass">{counts.side}</strong> en el banquillo
                </>
              )}
            </p>
          </div>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex flex-col gap-8">
          {zones.map((z) => {
            const list = items(z);
            return (
              <section key={z} aria-labelledby={`zona-${z}`} className="flex flex-col gap-3">
                <h2 id={`zona-${z}`} className="flex items-baseline gap-3 border-b border-line pb-2 font-display text-2xl font-medium">
                  {ZONE_LABEL[z]}
                  <span className="tabular text-base text-muted">
                    {counts[z]}
                    {goal[z] && ` de ${goal[z]}`}
                  </span>
                </h2>
                {list.length === 0 ? (
                  <p className="text-sm text-muted">
                    {z === "commander"
                      ? "Elige una criatura legendaria de tu colección y ponla aquí."
                      : z === "side"
                        ? "Sin cartas en el banquillo."
                        : "Busca en tu colección y agrega cartas."}
                  </p>
                ) : z === "commander" ? (
                  <ul className="divide-y divide-line/60">
                    {list.map((c) => (
                      <DeckCardItem key={`${c.entryId}-${c.zone}`} deckId={deck.id} card={c} zones={zones} />
                    ))}
                  </ul>
                ) : (
                  <div className="flex flex-col gap-4">
                    {groupByType(list).map(([label, cs]) => (
                      <div key={label}>
                        <h3 className="text-sm font-medium text-muted">
                          {label} <span className="tabular">({cs.reduce((n, c) => n + c.quantity, 0)})</span>
                        </h3>
                        <ul className="divide-y divide-line/60">
                          {cs.map((c) => (
                            <DeckCardItem key={`${c.entryId}-${c.zone}`} deckId={deck.id} card={c} zones={zones} />
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
          <div className="lg:hidden">
            <DeckStats id="curva-movil" cards={deck.cards.filter((c) => c.zone !== "side")} />
          </div>
        </div>
        <aside className="order-first flex flex-col gap-4 lg:order-none">
          {warnings.length > 0 && (
            <section aria-labelledby="avisos" className="rounded-xl border border-brass/40 bg-brass/5 px-4 py-3">
              <h2 id="avisos" className="font-medium text-brass">
                Para que sea legal en {FORMAT_LABEL[deck.format]}
              </h2>
              <ul className="mt-1 list-disc pl-5 text-sm">
                {warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </section>
          )}
          <AddFromCollection deckId={deck.id} zones={commander ? ["main", "commander"] : ["main", "side"]} />
          <div className="hidden lg:block">
            <DeckStats id="curva" cards={deck.cards.filter((c) => c.zone !== "side")} />
          </div>
        </aside>
      </div>
    </div>
    </CardGallery>
  );
}
