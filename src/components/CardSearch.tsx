"use client";

import { useEffect, useId, useRef, useState, type RefObject } from "react";
import type { NameMatch } from "@/lib/scryfall";
import { IconSearch } from "./icons";
import { inputClass } from "./ui";

/** Buscador con autocompletar de nombres en inglés o español (Scryfall), navegable con teclado. */
export function CardSearch({
  onSelect,
  inputRef,
  initialQuery,
  label = "¿Qué carta tienes?",
}: {
  initialQuery?: string;
  label?: string;
  /** Recibe el nombre en inglés (el que usa Scryfall) y la sugerencia elegida. */
  onSelect: (name: string, match: NameMatch) => void;
  inputRef: RefObject<HTMLInputElement | null>;
}) {
  const [q, setQ] = useState(initialQuery ?? "");
  const [names, setNames] = useState<NameMatch[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [error, setError] = useState<string | null>(null);
  const listId = useId();
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const t = setTimeout(async () => {
      abort.current?.abort();
      const ctrl = new AbortController();
      abort.current = ctrl;
      try {
        const res = await fetch(`/api/scryfall/autocomplete?q=${encodeURIComponent(term)}`, {
          signal: ctrl.signal,
        });
        const body = await res.json();
        if (!res.ok) throw new Error(body.error);
        setNames(body.matches);
        setActive(body.matches.length ? 0 : -1);
        setError(null);
      } catch (e) {
        if ((e as Error).name !== "AbortError") setError("Scryfall no responde, intenta de nuevo.");
      }
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  function choose(m: NameMatch) {
    setQ(m.printedName ?? m.name);
    setOpen(false);
    setNames([]);
    onSelect(m.name, m);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, names.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const pick = (showList ? visible[active] : undefined) ?? (q.trim().length >= 2 ? { name: q.trim() } : null);
      if (pick) choose(pick);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  // Con menos de 2 letras no se muestran sugerencias viejas.
  const visible = q.trim().length >= 2 ? names : [];
  const showList = open && visible.length > 0;

  return (
    <div className="relative">
      <label htmlFor={`${listId}-input`} className="mb-1.5 block font-display text-xl font-medium">
        {label}
      </label>
      <div className="relative">
      <IconSearch className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted" />
      <input
        id={`${listId}-input`}
        ref={inputRef}
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        autoFocus={!initialQuery}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={onKeyDown}
        placeholder="En inglés o en español, ej. Llanowar Elves o Elfos de Llanowar"
        className={`${inputClass} min-h-13 pl-11 text-lg`}
      />
      </div>
      {error && (
        <p role="alert" className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      )}
      {showList && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1.5 max-h-80 w-full overflow-auto rounded-lg border border-line bg-surface py-1.5 shadow-float"
        >
          {visible.map((n, i) => (
            <li
              key={n.name}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(n);
              }}
              onMouseEnter={() => setActive(i)}
              className={`mx-1.5 cursor-pointer rounded-md px-3 py-2.5 ${
                i === active ? "bg-raised text-ink" : "text-ink/85"
              }`}
            >
              {n.printedName && n.printedName !== n.name ? (
                <>
                  <span className="font-display text-lg">{n.printedName}</span>{" "}
                  <span className="text-sm text-muted">({n.name})</span>
                </>
              ) : (
                <span className="font-display text-lg">{n.name}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
