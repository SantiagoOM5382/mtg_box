import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUserId } from "@/auth";
import { SetIcon } from "@/components/SetIcon";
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
      <div className="flex flex-col gap-4">
        <Link href="/sets" className="self-start text-sm text-muted hover:text-ink">
          Volver a expansiones
        </Link>
        <div className="flex flex-wrap items-center gap-4">
          <SetIcon code={code} className="size-10 text-brass" />
          <div>
            <h1 className="font-display text-3xl font-medium leading-tight">{set.name}</h1>
            <p className="text-muted">
              {code.toUpperCase()}
              {set.releasedAt ? `, ${set.releasedAt.slice(0, 4)}` : ""}
            </p>
          </div>
        </div>

        <div className="flex max-w-xl flex-col gap-2">
          <p>
            Tienes <strong className="font-display text-2xl text-brass">{ownedCount}</strong> de{" "}
            <strong className="font-display text-2xl">{total}</strong> cartas del set principal ({pct} %).
          </p>
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={ownedCount}
            aria-label="Progreso de la expansión"
            className="h-2.5 overflow-hidden rounded-full bg-felt-deep ring-1 ring-line"
          >
            <div className="h-full rounded-full bg-brass" style={{ width: `${pct}%` }} />
          </div>
          <p className="text-sm text-muted">
            Cuenta como tenida si tienes cualquier versión de la carta en esta expansión (normal, foil, arte
            extendido…).
          </p>
        </div>

        <nav aria-label="Mostrar" className="flex gap-1">
          {TABS.map((t) => (
            <Link
              key={t.value}
              href={t.value === "all" ? `/sets/${code}` : `/sets/${code}?show=${t.value}`}
              aria-current={show === t.value ? "page" : undefined}
              scroll={false}
              className={`flex min-h-11 items-center rounded-md px-4 ${
                show === t.value ? "bg-raised text-ink ring-1 ring-brass/60" : "text-muted hover:text-ink"
              }`}
            >
              {t.label}
              {t.value === "missing" && ` (${total - ownedCount})`}
              {t.value === "owned" && ` (${ownedCount})`}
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
        <ul className="grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8">
          {visible.map(({ card, quantity }) => {
            const have = quantity > 0;
            return (
              <li key={card.collectorNumber} className="flex flex-col gap-1">
                <div className="relative">
                  {card.imageSmall ? (
                    <Image
                      src={card.imageSmall}
                      alt={card.name}
                      width={146}
                      height={204}
                      className={`aspect-[146/204] w-full rounded-[4.5%] object-cover ${
                        have ? "shadow-[0_4px_12px_rgb(0_0_0/0.45)]" : "opacity-35 grayscale"
                      }`}
                    />
                  ) : (
                    <div className="flex aspect-[146/204] w-full items-center justify-center rounded bg-surface p-2 text-center text-xs">
                      {card.name}
                    </div>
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
                    className="self-start text-sm text-brass underline-offset-4 hover:underline"
                    aria-label={`Agregar ${card.name}`}
                  >
                    Agregar
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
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
                  {e.imageSmall ? (
                    <Image
                      src={e.imageSmall}
                      alt={e.name}
                      width={146}
                      height={204}
                      className="aspect-[146/204] w-full rounded-[4.5%] object-cover shadow-[0_4px_12px_rgb(0_0_0/0.45)]"
                    />
                  ) : (
                    <div className="flex aspect-[146/204] w-full items-center justify-center rounded bg-surface p-2 text-center text-xs">
                      {e.name}
                    </div>
                  )}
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
