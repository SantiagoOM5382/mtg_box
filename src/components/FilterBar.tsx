"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { COLOR_FILTERS, RARITIES, type ColorFilter } from "@/lib/filters";
import { COLOR_LABEL, RARITY_LABEL } from "@/lib/format";
import { ManaPip } from "./ManaPip";
import { IconClose, IconFilter, IconSearch, IconSwap } from "./icons";
import { IconButton, inputClass } from "./ui";

const selectClass = `${inputClass} pr-8 lg:w-auto`;

export function FilterBar({
  sets,
  allowPriceSort = true,
  tradeLabel = "Para cambio",
}: {
  sets: { code: string; name: string }[];
  /** En un perfil público con precios ocultos no se ofrece ordenar por precio. */
  allowPriceSort?: boolean;
  tradeLabel?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [type, setType] = useState(params.get("type") ?? "");
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  // Último estado de filtros pedido. La URL real tarda en cambiar (espera al servidor), así que
  // clics seguidos y debounces se construyen sobre esto y no sobre la URL del último render.
  const latest = useRef(params.toString());
  // Lo que se pinta: los filtros pedidos mientras la navegación está en curso.
  const [shown, setShown] = useOptimistic(params.toString());

  useEffect(() => {
    // Cuando no hay navegación en curso, la URL manda (p. ej. botón atrás o un enlace).
    if (!pending) latest.current = params.toString();
  }, [params, pending]);

  const view = new URLSearchParams(shown);
  const colors = (view.get("colors") ?? "").split(",").filter(Boolean) as ColorFilter[];
  const trade = view.get("trade") === "1";
  const hasFilters = ["q", "colors", "set", "rarity", "type", "trade"].some((k) => view.get(k));

  function update(changes: Record<string, string | null>) {
    const next = new URLSearchParams(latest.current);
    next.delete("page"); // con otros filtros la página actual ya no significa nada
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    const qs = next.toString();
    latest.current = qs;
    startTransition(() => {
      setShown(qs);
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    });
  }

  function debounced(key: string, value: string) {
    clearTimeout(timers.current[key]);
    timers.current[key] = setTimeout(() => update({ [key]: value.trim() || null }), 300);
  }

  function clearTimers() {
    for (const t of Object.values(timers.current)) clearTimeout(t);
    timers.current = {};
  }

  useEffect(() => clearTimers, []);

  function toggleColor(c: ColorFilter) {
    const set = new Set(colors);
    if (set.has(c)) set.delete(c);
    else set.add(c);
    update({ colors: COLOR_FILTERS.filter((x) => set.has(x)).join(",") || null });
  }

  const activeAdvanced = ["set", "rarity", "type", "sort"].filter((k) => view.get(k)).length;
  const sheet = useRef<HTMLDialogElement>(null);

  const advanced = (
    <>
      <label className="flex flex-col gap-1">
        <span className="text-sm text-muted">Expansión</span>
        <select
          value={view.get("set") ?? ""}
          onChange={(e) => update({ set: e.target.value || null })}
          className={`${selectClass} lg:max-w-56`}
        >
          <option value="">Todas</option>
          {sets.map((s) => (
            <option key={s.code} value={s.code}>
              {s.name} ({s.code.toUpperCase()})
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-sm text-muted">Rareza</span>
        <select
          value={view.get("rarity") ?? ""}
          onChange={(e) => update({ rarity: e.target.value || null })}
          className={selectClass}
        >
          <option value="">Todas</option>
          {RARITIES.map((r) => (
            <option key={r} value={r}>
              {RARITY_LABEL[r]}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1 lg:w-40">
        <span className="text-sm text-muted">Tipo</span>
        <input
          value={type}
          onChange={(e) => {
            setType(e.target.value);
            debounced("type", e.target.value);
          }}
          placeholder="Ej. Creature"
          className={inputClass}
        />
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-sm text-muted">Ordenar por</span>
        <select
          value={!allowPriceSort && view.get("sort") === "price" ? "name" : (view.get("sort") ?? "name")}
          onChange={(e) => update({ sort: e.target.value === "name" ? null : e.target.value })}
          className={selectClass}
        >
          <option value="name">Nombre</option>
          <option value="set">Expansión</option>
          <option value="qty">Cantidad</option>
          {allowPriceSort && <option value="price">Precio</option>}
        </select>
      </label>
    </>
  );

  return (
    <section
      aria-label="Filtros"
      className="flex flex-col gap-3 rounded-2xl border border-line/60 bg-felt-deep/50 p-3 transition-opacity data-[pending]:opacity-80 sm:p-4"
      data-pending={pending || undefined}
    >
      <div className="flex flex-wrap items-end gap-3">
        <label className="relative flex min-w-0 flex-1 basis-40 flex-col gap-1">
          <span className="sr-only">Nombre</span>
          <IconSearch className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              debounced("q", e.target.value);
            }}
            placeholder="Buscar por nombre, en inglés o español"
            className={`${inputClass} pl-10`}
          />
        </label>
        <div className="hidden items-end gap-3 lg:flex">{advanced}</div>
        <button
          type="button"
          onClick={() => sheet.current?.showModal()}
          className="flex min-h-11 items-center gap-2 rounded-md border border-line px-3 text-sm font-medium hover:bg-raised lg:hidden"
        >
          <IconFilter className="size-5 text-brass" />
          Filtros
          {activeAdvanced > 0 && (
            <span className="tabular rounded-full bg-brass px-1.5 text-xs font-bold text-brass-ink">{activeAdvanced}</span>
          )}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <div className="flex flex-wrap items-center gap-0.5" role="group" aria-label="Colores">
          {COLOR_FILTERS.map((c) => {
            const on = colors.includes(c);
            return (
              <button
                key={c}
                type="button"
                aria-pressed={on}
                title={COLOR_LABEL[c]}
                onClick={() => toggleColor(c)}
                className={`flex size-11 items-center justify-center rounded-full transition ${
                  on ? "bg-raised ring-2 ring-brass" : colors.length ? "opacity-45 hover:opacity-100" : "hover:bg-raised"
                }`}
              >
                <ManaPip color={c} className="size-7" />
                <span className="sr-only">{COLOR_LABEL[c]}</span>
              </button>
            );
          })}
        </div>
        <span aria-hidden="true" className="mx-1 hidden h-6 w-px bg-line sm:block" />
        <button
          type="button"
          aria-pressed={trade}
          onClick={() => update({ trade: trade ? null : "1" })}
          className={`flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm transition-colors ${
            trade ? "border-brass bg-brass font-medium text-brass-ink" : "border-line text-muted hover:text-ink"
          }`}
        >
          <IconSwap className="size-4" />
          {tradeLabel}
        </button>
        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              clearTimers();
              setQ("");
              setType("");
              update({ q: null, colors: null, set: null, rarity: null, type: null, trade: null });
            }}
            className="ml-auto min-h-11 rounded-md px-3 text-sm text-brass underline-offset-4 hover:underline"
          >
            Quitar filtros
          </button>
        )}
      </div>

      <dialog
        ref={sheet}
        aria-label="Más filtros"
        onClick={(e) => {
          if (e.target === e.currentTarget) sheet.current?.close();
        }}
        className="m-0 mt-auto w-full max-w-none rounded-t-2xl border-t border-line bg-felt-deep p-0 text-ink backdrop:bg-felt-night/70 lg:hidden"
      >
        <div className="flex flex-col gap-4 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-medium">Filtros</h2>
            <IconButton label="Cerrar filtros" onClick={() => sheet.current?.close()}>
              <IconClose />
            </IconButton>
          </div>
          <div className="grid grid-cols-2 gap-3 [&>label:first-child]:col-span-2">{advanced}</div>
          <button
            type="button"
            onClick={() => sheet.current?.close()}
            className="min-h-12 rounded-md bg-brass font-medium text-brass-ink hover:bg-brass-strong"
          >
            Ver resultados
          </button>
        </div>
      </dialog>
    </section>
  );
}
