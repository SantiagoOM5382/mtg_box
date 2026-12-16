import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { CardImage } from "@/components/CardImage";
import { DeckCover } from "@/components/DeckCover";
import { buttonClass } from "@/components/ui";
import { artCrop } from "@/lib/contact";
import { ContactButton } from "@/components/ContactButton";
import { FilterBar } from "@/components/FilterBar";
import { Pager } from "@/components/Pager";
import { PublicCardTile } from "@/components/PublicCardTile";
import { StickyProfileBar } from "@/components/StickyProfileBar";
import { CardGallery } from "@/components/viewer/CardGallery";
import { listUserSets } from "@/lib/collection";
import { FORMAT_LABEL } from "@/lib/deck-rules";
import { parseFilters } from "@/lib/filters";
import { formatUsd } from "@/lib/format";
import { countPublicTrade, getPublicDeck, listPublicCollectionPage, listPublicDecks, publicSummary, shareImage } from "@/lib/public";
import { parsePage } from "@/lib/pagination";
import { fromPublicCard } from "@/lib/viewer-items";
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

  const [summary, decks, featured, sets, collection, tradeCount] = await Promise.all([
    publicSummary(p),
    listPublicDecks(p),
    p.featuredDeckId ? getPublicDeck(p, p.featuredDeckId) : null,
    listUserSets(p.userId),
    tab === "mazos" ? null : listPublicCollectionPage(p, filters, parsePage(sp.page)),
    countPublicTrade(p),
  ]);
  const cards = collection?.rows ?? [];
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
      <section className="flex flex-col gap-6">
        <div
          aria-hidden="true"
          className="relative -mx-4 -mt-6 h-36 overflow-hidden bg-felt-deep bg-lamp sm:mx-0 sm:mt-0 sm:h-56 sm:rounded-2xl sm:border sm:border-line"
        >
          {p.avatarUrl && (
            <div
              className="absolute inset-0 scale-110 bg-cover bg-center opacity-90 blur-[6px]"
              style={{ backgroundImage: `url(${JSON.stringify(p.avatarUrl)})` }}
            />
          )}
          <span className="absolute inset-0 bg-gradient-to-b from-transparent via-felt-night/20 to-felt/90" />
        </div>

        <div className="-mt-18 flex flex-col gap-6 px-1 sm:-mt-12 sm:px-6 lg:flex-row lg:items-end lg:justify-between">
          <div id="perfil-cabecera" className="relative flex flex-col gap-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-5">
              <Avatar
                url={p.avatarUrl}
                name={p.name}
                size="xl"
                className="shadow-float ring-offset-4 ring-offset-felt"
              />
              <div className="flex min-w-0 flex-col sm:pt-14">
                <h1 className="font-display text-4xl font-medium leading-tight sm:text-5xl">{p.name}</h1>
                <p className="text-muted">
                  <span className="text-brass">@{p.handle}</span>
                  {p.formats.length > 0 && (
                    <>
                      {", "}juega <span className="text-ink">{p.formats.map((f) => FORMAT_LABEL[f]).join(" y ")}</span>
                    </>
                  )}
                </p>
              </div>
            </div>
            {p.bio && <p className="max-w-prose text-lg text-ink/90">{p.bio}</p>}
            <dl className="flex flex-wrap gap-x-8 gap-y-1">
              <Stat label={summary.total === 1 ? "carta" : "cartas"} value={summary.total.toLocaleString("es-CO")} />
              <Stat label={summary.distinct === 1 ? "distinta" : "distintas"} value={summary.distinct.toLocaleString("es-CO")} />
              <Stat label={summary.decks === 1 ? "mazo" : "mazos"} value={String(summary.decks)} />
              {summary.valueUsd != null && <Stat label="valor estimado" value={formatUsd(summary.valueUsd)} />}
            </dl>
            {p.contactUrl && (
              <div className="flex">
                <ContactButton contactUrl={p.contactUrl} label="Contactar" className={buttonClass("primary")} />
              </div>
            )}
          </div>

          {featured && (
            <Link
              href={`${base}/decks/${featured.id}`}
              className="group relative flex min-h-44 w-full items-end gap-4 overflow-hidden rounded-xl border border-brass/40 bg-felt-deep p-4 shadow-card transition-[border-color,box-shadow] hover:border-brass hover:shadow-card-lift lg:max-w-md"
            >
              {commanders[0]?.imageNormal && (
                <>
                  <Image
                    src={artCrop(commanders[0].imageNormal)}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 28rem, 100vw"
                    className="object-cover opacity-50 transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none"
                  />
                  <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-felt-night via-felt-night/70 to-transparent" />
                  <span className="relative w-24 shrink-0 sm:w-28">
                    <CardImage
                      src={commanders[0].imageNormal}
                      alt={commanders[0].name}
                      name={commanders[0].name}
                      sizes="112px"
                      className="shadow-card-lift"
                    />
                  </span>
                </>
              )}
              <span className="relative flex flex-col gap-1">
                <span className="text-sm text-muted">Mazo principal</span>
                <span className="font-display text-xl leading-tight">
                  {featured.format === "commander" && commanders.length
                    ? `Juega Commander con ${commanders.map((c) => c.printedName ?? c.name).join(" y ")}`
                    : featured.name}
                </span>
                <span className="text-sm text-ink/75">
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
        </div>
      </section>

      <nav aria-label="Secciones del perfil" className="flex flex-wrap gap-1 border-b border-line">
        {tabs.map((t) => (
          <Link
            key={t.id}
            href={t.href}
            aria-current={tab === t.id ? "page" : undefined}
            className={`-mb-px flex min-h-11 items-center border-b-2 px-3 transition-colors ${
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
          <ul aria-label="Mazos" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {decks.map((d) => (
              <li key={d.id}>
                <DeckCover deck={d} href={`${base}/decks/${d.id}`} />
              </li>
            ))}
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
            <CardGallery items={cards.map((c) => fromPublicCard(c, p))}>
              <ul aria-label="Cartas" className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {cards.map((c) => (
                  <PublicCardTile key={c.key} card={c} contactUrl={p.contactUrl} />
                ))}
              </ul>
            </CardGallery>
          )}
          {collection && <Pager page={collection.page} pages={collection.pages} path={`/u/${p.handle}`} params={sp} />}
        </>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-row-reverse items-baseline justify-end gap-2">
      <dt className="text-muted">{label}</dt>
      <dd className="tabular font-display text-2xl font-bold text-brass">{value}</dd>
    </div>
  );
}
