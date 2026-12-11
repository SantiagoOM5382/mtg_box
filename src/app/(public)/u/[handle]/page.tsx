import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { ContactButton } from "@/components/ContactButton";
import { FilterBar } from "@/components/FilterBar";
import { PublicCardTile } from "@/components/PublicCardTile";
import { StickyProfileBar } from "@/components/StickyProfileBar";
import { listUserSets } from "@/lib/collection";
import { FORMAT_LABEL } from "@/lib/deck-rules";
import { parseFilters } from "@/lib/filters";
import { formatUsd } from "@/lib/format";
import { getPublicDeck, listPublicCollection, listPublicDecks, publicSummary, shareImage } from "@/lib/public";
import { loadProfile } from "./data";

type Props = {
  params: Promise<{ handle: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await loadProfile((await params).handle);
  if (!p) return { title: "Gabinete" };
  const [summary, img] = await Promise.all([publicSummary(p), shareImage(p)]);
  const plays = p.formats.length ? `Juega ${p.formats.map((f) => FORMAT_LABEL[f]).join(" y ")}. ` : "";
  const description = `${plays}${summary.total} cartas en su gabinete.`;
  return {
    title: `Gabinete de ${p.name}`,
    description,
    openGraph: { title: `Gabinete de ${p.name}`, description, images: img ? [img] : [] },
  };
}

export default async function PublicProfilePage({ params, searchParams }: Props) {
  const p = await loadProfile((await params).handle);
  if (!p) notFound();
  const sp = await searchParams;
  const tab = sp.tab === "mazos" ? "mazos" : sp.trade === "1" ? "cambio" : "coleccion";
  const filters = parseFilters(sp);

  const [summary, decks, featured, sets, cards, tradeCount] = await Promise.all([
    publicSummary(p),
    listPublicDecks(p),
    p.featuredDeckId ? getPublicDeck(p, p.featuredDeckId) : null,
    listUserSets(p.userId),
    tab === "mazos" ? [] : listPublicCollection(p, filters),
    listPublicCollection(p, { trade: true }).then((r) => r.length),
  ]);
  const commanders = featured?.cards.filter((c) => c.zone === "commander") ?? [];
  const base = `/u/${p.handle}`;
  const tabs = [
    { id: "coleccion", label: "Colección", href: base },
    { id: "cambio", label: `Para cambio (${tradeCount})`, href: `${base}?trade=1` },
    { id: "mazos", label: `Mazos (${decks.length})`, href: `${base}?tab=mazos` },
  ];

  return (
    <div className="flex flex-col gap-8">
      <StickyProfileBar
        watchId="perfil-cabecera"
        name={p.name}
        handle={p.handle}
        contactUrl={p.contactUrl}
        avatarUrl={p.avatarUrl}
      />
      <section id="perfil-cabecera" className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-4">
            <Avatar url={p.avatarUrl} name={p.name} size="xl" className="shadow-[0_8px_24px_rgb(0_0_0/0.5)]" />
            <h1 className="font-display text-4xl font-medium leading-tight">{p.name}</h1>
          </div>
          <p className="text-muted">
            @{p.handle}
            {p.formats.length > 0 && (
              <>
                {", "}juega <span className="text-ink">{p.formats.map((f) => FORMAT_LABEL[f]).join(" y ")}</span>
              </>
            )}
          </p>
          {p.bio && <p className="max-w-prose text-lg">{p.bio}</p>}
          <dl className="mt-2 flex flex-wrap gap-x-8 gap-y-1">
            <Stat label={summary.total === 1 ? "carta" : "cartas"} value={summary.total.toLocaleString("es-CO")} />
            <Stat label={summary.distinct === 1 ? "distinta" : "distintas"} value={summary.distinct.toLocaleString("es-CO")} />
            <Stat label={summary.decks === 1 ? "mazo" : "mazos"} value={String(summary.decks)} />
            {summary.valueUsd != null && <Stat label="valor estimado" value={formatUsd(summary.valueUsd)} />}
          </dl>
          {p.contactUrl && (
            <div className="mt-2 flex">
              <ContactButton
                contactUrl={p.contactUrl}
                label="Contactar"
                className="inline-flex min-h-11 items-center rounded-md bg-brass px-5 font-medium text-brass-ink hover:bg-brass-strong"
              />
            </div>
          )}
        </div>

        {featured && (
          <Link
            href={`${base}/decks/${featured.id}`}
            className="flex items-center gap-4 self-start rounded-lg border border-brass/40 bg-surface/60 p-3 hover:border-brass md:max-w-md"
          >
            {commanders[0]?.imageNormal ? (
              <Image
                src={commanders[0].imageNormal}
                alt={commanders[0].name}
                width={488}
                height={680}
                className="aspect-[488/680] w-28 shrink-0 rounded-[4.5%] object-cover shadow-[0_6px_16px_rgb(0_0_0/0.45)] sm:w-36"
              />
            ) : null}
            <span className="flex flex-col gap-1">
              <span className="text-sm text-muted">Mazo principal</span>
              <span className="font-display text-xl leading-tight">
                {featured.format === "commander" && commanders.length
                  ? `Juega Commander con ${commanders.map((c) => c.printedName ?? c.name).join(" y ")}`
                  : featured.name}
              </span>
              <span className="text-sm text-muted">
                {featured.format === "commander" && commanders.length ? `${featured.name}, ` : `${FORMAT_LABEL[featured.format]}, `}
                {(() => {
                  const n = featured.cards.filter((c) => c.zone !== "side").reduce((t, c) => t + c.quantity, 0);
                  return n === 1 ? "1 carta" : `${n} cartas`;
                })()}
              </span>
              <span className="text-sm text-brass">Ver el mazo</span>
            </span>
          </Link>
        )}
      </section>

      <nav aria-label="Secciones del perfil" className="flex flex-wrap gap-1 border-b border-line">
        {tabs.map((t) => (
          <Link
            key={t.id}
            href={t.href}
            aria-current={tab === t.id ? "page" : undefined}
            className={`-mb-px flex min-h-11 items-center border-b-2 px-3 ${
              tab === t.id ? "border-brass text-ink" : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {tab === "mazos" ? (
        decks.length === 0 ? (
          <p className="text-muted">{p.name} aún no ha armado mazos.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {decks.map((d) => {
              const total = d.format === "commander" ? d.commander + d.main : d.main;
              return (
                <li key={d.id}>
                  <Link
                    href={`${base}/decks/${d.id}`}
                    className="flex items-center gap-4 rounded-lg border border-line bg-surface/60 p-3 hover:border-brass/60 hover:bg-surface"
                  >
                    {d.commanderImage ? (
                      <Image
                        src={d.commanderImage}
                        alt=""
                        width={146}
                        height={204}
                        className="aspect-[488/680] w-14 shrink-0 rounded-[4.5%] object-cover"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="flex aspect-[488/680] w-14 shrink-0 items-center justify-center rounded-[4.5%] border border-line bg-felt-deep font-display text-2xl text-brass/70"
                      >
                        {d.name.trim().charAt(0).toUpperCase()}
                      </span>
                    )}
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-display text-lg leading-tight">{d.name}</span>
                      <span className="text-sm text-muted">
                        {FORMAT_LABEL[d.format]}, {total === 1 ? "1 carta" : `${total} cartas`}
                        {d.side > 0 ? ` + ${d.side} en banquillo` : ""}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )
      ) : (
        <>
          <FilterBar sets={sets} allowPriceSort={p.showPrices} />
          {cards.length === 0 ? (
            <p className="py-12 text-center text-muted">
              {tab === "cambio" && !filters.q && !filters.set
                ? `${p.name} no tiene cartas marcadas para cambio por ahora.`
                : "Ninguna carta coincide con estos filtros."}
            </p>
          ) : (
            <ul className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {cards.map((c) => (
                <PublicCardTile key={c.key} card={c} contactUrl={p.contactUrl} />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-row-reverse items-baseline justify-end gap-2">
      <dt className="text-muted">{label}</dt>
      <dd className="font-display text-2xl font-bold text-brass">{value}</dd>
    </div>
  );
}
