import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUserId } from "@/auth";
import type { DeckZone } from "@/db/schema";
import { ensureCardDetails } from "@/lib/backfill";
import { deckCounts, FORMAT_LABEL, validateDeck, ZONE_LABEL } from "@/lib/deck-rules";
import { getDeck } from "@/lib/decks";
import { AddFromCollection } from "./AddFromCollection";
import { DeckCardItem, type DeckItem } from "./DeckCardItem";
import { DeckHeader } from "./DeckHeader";

export const metadata = { title: "Mazo — Gabinete" };

const TYPE_GROUPS: [RegExp, string][] = [
  [/\bCreature\b/, "Criaturas"],
  [/\bPlaneswalker\b/, "Planeswalkers"],
  [/\bBattle\b/, "Batallas"],
  [/\bInstant\b/, "Instantáneos"],
  [/\bSorcery\b/, "Conjuros"],
  [/\bArtifact\b/, "Artefactos"],
  [/\bEnchantment\b/, "Encantamientos"],
  [/\bLand\b/, "Tierras"],
];

/** Agrupa por el tipo de la cara frontal, en el orden habitual de una lista de mazo. */
function groupByType<T extends { typeLine: string; quantity: number }>(cards: T[]) {
  const groups = new Map<string, T[]>();
  for (const c of cards) {
    const front = c.typeLine.split("//")[0];
    const label = TYPE_GROUPS.find(([re]) => re.test(front))?.[1] ?? "Otras";
    groups.set(label, [...(groups.get(label) ?? []), c]);
  }
  const order = [...TYPE_GROUPS.map(([, l]) => l), "Otras"];
  return [...groups.entries()].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
}

export default async function DeckPage({ params }: { params: Promise<{ id: string }> }) {
  const userId = await requireUserId();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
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

  return (
    <div className="flex flex-col gap-6">
      <Link href="/decks" className="self-start text-sm text-muted underline-offset-4 hover:text-ink hover:underline">
        Mazos
      </Link>
      <DeckHeader id={deck.id} name={deck.name} formatLabel={FORMAT_LABEL[deck.format]} />

      <p className="text-muted">
        {commander ? (
          <>
            <strong className="font-display text-2xl text-brass">{counts.commander + counts.main}</strong>/100 cartas
            contando el comandante
          </>
        ) : (
          <>
            <strong className="font-display text-2xl text-brass">{counts.main}</strong> en el principal
            {", "}
            <strong className="font-display text-xl text-brass">{counts.side}</strong> en el banquillo
          </>
        )}
      </p>

      {warnings.length > 0 && (
        <section aria-labelledby="avisos" className="rounded-lg border border-brass/40 bg-brass/5 px-4 py-3">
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

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
        <div className="flex flex-col gap-6">
          {zones.map((z) => {
            const list = items(z);
            return (
              <section key={z} aria-labelledby={`zona-${z}`} className="flex flex-col gap-2">
                <h2 id={`zona-${z}`} className="flex items-baseline gap-3 border-b border-line pb-1 font-display text-xl font-medium">
                  {ZONE_LABEL[z]}
                  <span className="text-base text-muted">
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
                  groupByType(list).map(([label, cs]) => (
                    <div key={label}>
                      <h3 className="text-sm font-medium text-muted">
                        {label} ({cs.reduce((n, c) => n + c.quantity, 0)})
                      </h3>
                      <ul className="divide-y divide-line/60">
                        {cs.map((c) => (
                          <DeckCardItem key={`${c.entryId}-${c.zone}`} deckId={deck.id} card={c} zones={zones} />
                        ))}
                      </ul>
                    </div>
                  ))
                )}
              </section>
            );
          })}
        </div>
        <div className="order-first lg:sticky lg:top-4 lg:order-none">
          <AddFromCollection deckId={deck.id} zones={commander ? ["main", "commander"] : ["main", "side"]} />
        </div>
      </div>
    </div>
  );
}
