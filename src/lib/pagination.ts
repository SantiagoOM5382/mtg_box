/** Paginación de listas largas (colección, perfil público, jugadores). Puro: se usa en servidor y pruebas. */

export const PAGE_SIZE = 60;
const MAX_PAGE = 10000;

/** `?page=` de la URL: entero ≥ 1; cualquier otra cosa es la página 1. */
export function parsePage(v: string | string[] | undefined): number {
  const n = Math.floor(Number(Array.isArray(v) ? v[0] : v));
  return Number.isFinite(n) && n >= 1 ? Math.min(n, MAX_PAGE) : 1;
}

export function pageCount(total: number, size = PAGE_SIZE): number {
  return Math.max(1, Math.ceil(total / size));
}

/**
 * Números a mostrar: primera, última y la actual ±`radius` (1; 0 en móvil); "…" donde se saltan dos o más
 * páginas.
 */
export function pageWindow(page: number, count: number, radius = 1): (number | "…")[] {
  const keep = [...new Set([1, page - radius, page, page + radius, count])].filter((n) => n >= 1 && n <= count).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  for (const n of keep) {
    const prev = out.at(-1);
    if (typeof prev === "number" && n - prev === 2) out.push(prev + 1);
    else if (typeof prev === "number" && n - prev > 2) out.push("…");
    out.push(n);
  }
  return out;
}
