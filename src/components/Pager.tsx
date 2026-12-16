import Link from "next/link";
import { IconChevronLeft, IconChevronRight } from "@/components/icons";
import { pageWindow } from "@/lib/pagination";

type Props = {
  page: number;
  pages: number;
  /** Ruta sin query, p. ej. `/collection`. */
  path: string;
  /** Filtros actuales de la URL; `page` se pone aquí (y se omite en la 1). */
  params: Record<string, string | string[] | undefined>;
};

// En móvil "Anterior"/"Siguiente" quedan solo con la flecha (el texto sigue para lectores de pantalla) y la
// ventana es compacta, para que todo quepa en una línea a 360 px.
const cell =
  "tabular inline-flex min-h-11 min-w-11 items-center justify-center rounded-md px-2 font-medium transition-colors sm:px-3";

export function Pager({ page, pages, path, params }: Props) {
  if (pages <= 1) return null;

  const href = (n: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      const value = Array.isArray(v) ? v[0] : v;
      if (value && k !== "page" && k !== "carta") q.set(k, value);
    }
    if (n > 1) q.set("page", String(n));
    const qs = q.toString();
    return qs ? `${path}?${qs}` : path;
  };

  return (
    <nav aria-label="Páginas" className="flex flex-wrap items-center justify-center gap-0.5 pt-4 sm:gap-1">
      {page > 1 ? (
        <Link href={href(page - 1)} rel="prev" className={`${cell} gap-1 text-ink hover:bg-raised`}>
          <IconChevronLeft className="size-4" />
          <span className="sr-only sm:not-sr-only">Anterior</span>
        </Link>
      ) : (
        <span aria-disabled="true" className={`${cell} gap-1 text-muted/50`}>
          <IconChevronLeft className="size-4" />
          <span className="sr-only sm:not-sr-only">Anterior</span>
        </span>
      )}
      {/* Móvil: solo primera, actual y última; desde sm, también las vecinas. */}
      <Pages items={pageWindow(page, pages, 0)} page={page} href={href} className="flex sm:hidden" />
      <Pages items={pageWindow(page, pages)} page={page} href={href} className="hidden sm:flex" />
      {page < pages ? (
        <Link href={href(page + 1)} rel="next" className={`${cell} gap-1 text-ink hover:bg-raised`}>
          <span className="sr-only sm:not-sr-only">Siguiente</span>
          <IconChevronRight className="size-4" />
        </Link>
      ) : (
        <span aria-disabled="true" className={`${cell} gap-1 text-muted/50`}>
          <span className="sr-only sm:not-sr-only">Siguiente</span>
          <IconChevronRight className="size-4" />
        </span>
      )}
    </nav>
  );
}

function Pages({
  items,
  page,
  href,
  className,
}: {
  items: (number | "…")[];
  page: number;
  href: (n: number) => string;
  className: string;
}) {
  return (
    <ol className={`${className} items-center gap-0.5 sm:gap-1`}>
      {items.map((n, i) =>
        n === "…" ? (
          <li key={`gap-${i}`} aria-hidden="true" className="px-1 text-muted">
            …
          </li>
        ) : (
          <li key={n}>
            <Link
              href={href(n)}
              aria-current={n === page ? "page" : undefined}
              className={`${cell} ${n === page ? "bg-brass text-felt-night" : "text-ink hover:bg-raised"}`}
            >
              {n}
            </Link>
          </li>
        ),
      )}
    </ol>
  );
}
