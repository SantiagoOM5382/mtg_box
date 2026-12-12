import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUserId } from "@/auth";
import { CardImage } from "@/components/CardImage";
import { IconChevronLeft, IconPlus } from "@/components/icons";
import { SetIcon } from "@/components/SetIcon";
import { CardGallery } from "@/components/viewer/CardGallery";
import { ViewerTrigger } from "@/components/viewer/ViewerTrigger";
import { fromSetCard } from "@/lib/viewer-items";
import { listCollection, ownedBySet } from "@/lib/collection";
import { getSet, getSetMainCards } from "@/lib/scryfall";
import { buildChecklist, extrasOutsideMain, mainSetCards } from "@/lib/sets";

type Show = "all" | "missing" | "owned";
const TABS: { value: Show; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "missing", label: "Me faltan" },
  { value: "owned", label: "Tengo" },
];

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return { title: `${code.toUpperCase()} — Gabinete` };
}

export default async function SetPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const userId = await requireUserId();
  const code = (await params).code.toLowerCase();
  if (!/^[a-z0-9]{2,8}$/.test(code)) notFound();
  const rawShow = (await searchParams).show;
  const show: Show = rawShow === "missing" || rawShow === "owned" ? rawShow : "all";

  const set = await getSet(code);
  if (!set) notFound();
  const [prints, owned, ownedRows] = await Promise.all([
    getSetMainCards(code),
    ownedBySet(userId, code),
    listCollection(userId, { set: code }),
  ]);
  const main = mainSetCards(prints, set.printedSize);
  const { rows, ownedCount, total } = buildChecklist(main, owned);
  const extras = show === "missing" ? [] : extrasOutsideMain(main, ownedRows);
  const visible = rows.filter((r) => (show === "missing" ? r.quantity === 0 : show === "owned" ? r.quantity > 0 : true));
  const pct = total ? Math.floor((ownedCount / total) * 100) : 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-5">
        <Link
          href="/sets"
          className="-ml-2 inline-flex min-h-11 items-center gap-1 self-start rounded-md px-2 text-sm text-muted hover:text-ink"
        >
          <IconChevronLeft className="size-4" />
          Volver a expansiones
        </Link>
        <header className="relative overflow-hidden rounded-2xl border border-line bg-surface/60 p-5 sm:p-7">
          <SetIcon
            code={code}
            className="pointer-events-none absolute -right-6 -top-6 size-48 text-brass/[0.07] sm:size-64"
          />
          <div className="relative flex flex-col gap-5">
            <div className="flex items-center gap-4">
              <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-felt-deep ring-1 ring-brass/40">
                <SetIcon code={code} className="size-10 text-brass" />
              </span>
              <div className="min-w-0">
                <h1 className="font-display text-3xl font-medium leading-tight sm:text-4xl">{set.name}</h1>
                <p className="text-muted">
                  {code.toUpperCase()}
                  {set.releasedAt ? `, ${set.releasedAt.slice(0, 4)}` : ""}
                </p>
              </div>
            </div>

            <div className="flex max-w-2xl flex-col gap-2">
              <p className="flex flex-wrap items-baseline gap-x-2">
                <span>
                  Tienes <strong className="tabular font-display text-3xl text-brass">{ownedCount}</strong> de{" "}
                  <strong className="tabular font-display text-3xl">{total}</strong> cartas del set principal
                </span>
                <span className="tabular text-muted">({pct} %)</span>
              </p>
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={total}
                aria-valuenow={ownedCount}
                aria-label="Progreso de la expansión"
                className="h-3 overflow-hidden rounded-full bg-felt-deep ring-1 ring-line"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-brass/80 to-brass-strong"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className="text-sm text-muted">
                Cuenta como tenida si tienes cualquier versión de la carta en esta expansión (normal, foil, arte
                extendido…).
              </p>
            </div>
          </div>
        </header>

        <nav
          aria-label="Mostrar"
          className="flex self-start rounded-lg border border-line bg-felt-deep/60 p-1"
        >
          {TABS.map((t) => (
            <Link
              key={t.value}
              href={t.value === "all" ? `/sets/${code}` : `/sets/${code}?show=${t.value}`}
              aria-current={show === t.value ? "page" : undefined}
              scroll={false}
              className={`flex min-h-11 items-center rounded-md px-4 text-sm transition-colors ${
                show === t.value ? "bg-raised text-ink shadow-card" : "text-muted hover:text-ink"
              }`}
            >
              {t.label}
              {t.value === "missing" && <span className="tabular ml-1">({total - ownedCount})</span>}
              {t.value === "owned" && <span className="tabular ml-1">({ownedCount})</span>}
            </Link>
          ))}
        </nav>
      </div>

      {visible.length === 0 ? (
        <p className="py-12 text-center text-muted">
          {show === "missing"
            ? "¡No te falta ninguna! Completaste el set."
            : extras.length
              ? "Aún no tienes cartas del set principal."
              : "Aún no tienes cartas de esta expansión."}
        </p>
      ) : (
        <CardGallery items={visible.filter((r) => r.quantity > 0).map((r) => fromSetCard(r.card, r.quantity))}>
        <ul aria-label="Cartas" className="grid grid-cols-3 gap-x-3 gap-y-6 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8">
          {visible.map(({ card, quantity }) => {
            const have = quantity > 0;
            return (
              <li key={card.collectorNumber} className="flex flex-col gap-1">
                <div className="relative">
                  {have ? (
                    <ViewerTrigger itemKey={card.scryfallId} label={card.name}>
                      <CardImage src={card.imageNormal ?? card.imageSmall} alt={card.name} name={card.name} sizes="(min-width: 1280px) 140px, (min-width: 640px) 22vw, 30vw" />
                    </ViewerTrigger>
                  ) : (
                    <CardImage
                      src={card.imageSmall}
                      alt={card.name}
                      name={card.name}
                      sizes="(min-width: 1280px) 140px, (min-width: 640px) 22vw, 30vw"
                            className="opacity-35 shadow-none grayscale"
                    />
                  )}
                  {have && (
                    <span className="absolute -right-1 top-[14%] rounded-l-md rounded-r-sm bg-brass px-1.5 py-0.5 font-display text-sm font-bold leading-none text-brass-ink shadow">
                      ×{quantity}
                    </span>
                  )}
                </div>
                <p className={`text-sm leading-tight ${have ? "" : "text-muted"}`}>
                  <span className="text-muted">#{card.collectorNumber}</span> {card.name}
                </p>
                {!have && (
                  <Link
                    href={`/add?name=${encodeURIComponent(card.name)}`}
                    className="-ml-1 inline-flex min-h-9 items-center gap-1 self-start rounded-md px-1 text-sm text-brass hover:bg-raised"
                    aria-label={`Agregar ${card.name}`}
                  >
                    <IconPlus className="size-4" />
                    Agregar
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
        </CardGallery>
      )}

      {extras.length > 0 && (
        <section aria-labelledby="extras-title" className="flex flex-col gap-3 border-t border-line pt-6">
          <div>
            <h2 id="extras-title" className="font-display text-xl font-medium">
              También tienes de esta expansión
            </h2>
            <p className="text-sm text-muted">
              Cartas fuera del set principal (mazos de inicio, promos o versiones especiales). No cuentan en el
              progreso.
            </p>
          </div>
          <ul className="grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8">
            {extras.map((e) => (
              <li key={e.key} className="flex flex-col gap-1">
                <div className="relative">
                  <CardImage
                    src={e.imageSmall}
                    alt={e.name}
                    name={e.name}
                    sizes="(min-width: 1280px) 140px, (min-width: 640px) 22vw, 30vw"
                  />
                  <span className="absolute -right-1 top-[14%] rounded-l-md rounded-r-sm bg-brass px-1.5 py-0.5 font-display text-sm font-bold leading-none text-brass-ink shadow">
                    ×{e.quantity}
                  </span>
                </div>
                <p className="text-sm leading-tight">
                  <span className="text-muted">{e.numbers.map((n) => `#${n}`).join(", ")}</span> {e.name}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
