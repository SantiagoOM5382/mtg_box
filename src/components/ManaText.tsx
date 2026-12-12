import { Fragment } from "react";
import { parseSymbols } from "@/lib/symbols";

function Symbols({ text, className }: { text: string; className: string }) {
  return parseSymbols(text).map((s, i) =>
    s.type === "text" ? (
      <Fragment key={i}>{s.value}</Fragment>
    ) : (
      // eslint-disable-next-line @next/next/no-img-element -- SVG diminuto del CDN de Scryfall
      <img
        key={i}
        src={s.url}
        alt={s.label}
        title={s.label}
        className={`inline-block align-[-0.15em] ${className}`}
        loading="lazy"
      />
    ),
  );
}

/** Coste de maná con los símbolos de la carta, p. ej. {2}{U}{U}. */
export function ManaCost({ cost, size = "md" }: { cost: string | null; size?: "sm" | "md" }) {
  if (!cost) return null;
  const dim = size === "sm" ? "size-4" : "size-5";
  return (
    <span className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap">
      {cost.split("//").map((part, i) => (
        <Fragment key={i}>
          {i > 0 && <span className="px-1 text-muted">{"//"}</span>}
          <Symbols text={part.trim()} className={`${dim} drop-shadow-[0_1px_0_rgb(0_0_0/0.6)]`} />
        </Fragment>
      ))}
    </span>
  );
}

/** Texto de reglas: un párrafo por línea, símbolos en línea y el texto recordatorio atenuado. */
export function RulesText({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-2 leading-relaxed">
      {text.split("\n").map((line, i) => (
        <p key={i}>
          {line.split(/(\([^)]*\))/).map((chunk, j) =>
            chunk.startsWith("(") ? (
              <span key={j} className="italic text-muted">
                <Symbols text={chunk} className="size-[0.95em]" />
              </span>
            ) : (
              <Symbols key={j} text={chunk} className="size-[0.95em]" />
            ),
          )}
        </p>
      ))}
    </div>
  );
}
