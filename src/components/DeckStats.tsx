import { ManaPip } from "@/components/ManaPip";
import { COLORS, colorPips, manaCurve } from "@/lib/deck-stats";

const COLOR_NAME = { W: "blanco", U: "azul", B: "negro", R: "rojo", G: "verde" } as const;

type StatCard = { manaValue: number; typeLine: string; quantity: number; colorIdentity: string[] };

/** Curva de maná (barras proporcionales, sin librería) y cuántas cartas aportan a cada color. */
export function DeckStats({ id, cards }: { id: string; cards: StatCard[] }) {
  const curve = manaCurve(cards);
  const max = Math.max(1, ...curve);
  const spells = curve.reduce((a, b) => a + b, 0);
  const pips = colorPips(cards);
  const colors = COLORS.filter((c) => pips[c] > 0);

  return (
    <section aria-labelledby={id} className="flex flex-col gap-4 rounded-xl border border-line bg-surface/60 p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={id} className="font-display text-lg font-medium">
          Curva de maná
        </h2>
        <span className="tabular text-sm text-muted">
          {spells === 1 ? "1 hechizo" : `${spells} hechizos`}
        </span>
      </div>
      {spells === 0 ? (
        <p className="text-sm text-muted">Aparece cuando agregues hechizos. Las tierras no cuentan.</p>
      ) : (
        <ol className="grid h-28 grid-cols-8 items-end gap-1.5">
          {curve.map((n, i) => {
            const mv = i === 7 ? "7+" : String(i);
            return (
              <li key={mv} className="flex h-full flex-col items-center justify-end gap-1">
                <span className="sr-only">{`${n === 1 ? "1 carta" : `${n} cartas`} de valor ${mv}`}</span>
                <span className="tabular text-xs text-muted" aria-hidden="true">
                  {n > 0 ? n : ""}
                </span>
                <span
                  aria-hidden="true"
                  className={`w-full rounded-t-sm ${n > 0 ? "bg-brass/80" : "bg-line/60"}`}
                  style={{ height: n > 0 ? `${Math.max(6, (n / max) * 72)}%` : "2px" }}
                />
                <span className="tabular text-xs text-muted" aria-hidden="true">
                  {mv}
                </span>
              </li>
            );
          })}
        </ol>
      )}
      {colors.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-line pt-3">
          <h3 className="text-sm font-medium text-muted">Colores</h3>
          <ul className="flex flex-wrap gap-x-4 gap-y-2">
            {colors.map((c) => (
              <li key={c} className="flex items-center gap-1.5">
                <span className="sr-only">{`${pips[c]} cartas de color ${COLOR_NAME[c]}`}</span>
                <ManaPip color={c} className="size-5" />
                <span className="tabular text-sm" aria-hidden="true">
                  {pips[c]}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
