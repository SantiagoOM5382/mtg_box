"use client";

import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { inputClass } from "./ui";

/** Buscador con autocompletar de nombres (Scryfall), navegable con teclado. */
export function CardSearch({
  onSelect,
  inputRef,
  initialQuery,
  label = "¿Qué carta tienes?",
}: {
  initialQuery?: string;
  label?: string;
  onSelect: (name: string) => void;
  inputRef: RefObject<HTMLInputElement | null>;
}) {
  const [q, setQ] = useState(initialQuery ?? "");
  const [names, setNames] = useState<string[]>([]);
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
        setNames(body.names);
        setActive(body.names.length ? 0 : -1);
        setError(null);
      } catch (e) {
        if ((e as Error).name !== "AbortError") setError("Scryfall no responde, intenta de nuevo.");
      }
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  function choose(name: string) {
    setQ(name);
    setOpen(false);
    setNames([]);
    onSelect(name);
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
      const pick = (showList ? visible[active] : undefined) ?? (q.trim().length >= 2 ? q.trim() : null);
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
        placeholder="Escribe el nombre en inglés, ej. Llanowar Elves"
        className={`${inputClass} text-lg`}
      />
      {error && (
        <p role="alert" className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      )}
      {showList && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1 max-h-80 w-full overflow-auto rounded-md border border-line bg-surface py-1 shadow-[0_10px_30px_rgb(0_0_0/0.5)]"
        >
          {visible.map((n, i) => (
            <li
              key={n}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(n);
              }}
              onMouseEnter={() => setActive(i)}
              className={`cursor-pointer px-3 py-2.5 ${i === active ? "bg-raised text-ink" : "text-muted"}`}
            >
              {n}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
