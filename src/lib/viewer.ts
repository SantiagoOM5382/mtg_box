/** Ítems y navegación de la ficha de carta. Sin dependencias de servidor: se usa en el cliente. */

export type ViewerItem = {
  /** Clave única dentro de la rejilla; va en la URL como `?carta=`. */
  key: string;
  scryfallId: string;
  name: string;
  printedName: string | null;
  lang: string;
  finish: string;
  imageNormal: string | null;
  setCode: string;
  setName: string;
  collectorNumber: string;
  rarity: string;
  quantity?: number;
  /** Solo en las páginas del dueño. */
  owner?: {
    entryIds: string[];
    forTrade: boolean;
    copies: { label: string; quantity: number }[];
    decks: { id: string; name: string; quantity: number }[];
  };
  /** Solo en el perfil público. */
  public?: { forTradeQuantity: number; contactUrl: string | null; askText: string };
  showPrices: boolean;
};

export function neighbors(keys: string[], current: string): { prev: string | null; next: string | null } {
  const i = keys.indexOf(current);
  if (i < 0) return { prev: null, next: null };
  return { prev: keys[i - 1] ?? null, next: keys[i + 1] ?? null };
}

/** La búsqueda actual con la carta abierta (o sin ella), conservando filtros y pestañas. */
export function withCard(search: string, key: string | null): string {
  const p = new URLSearchParams(search);
  p.delete("carta");
  if (key) p.set("carta", key);
  return `?${p.toString()}`;
}

type StageFace = { name: string; imageNormal: string | null; imageLarge: string | null };

/**
 * Imágenes de cada cara para voltear la carta grande, o null si no se voltea. Si la copia está en otro
 * idioma y Scryfall no tiene esa edición localizada, el frente es la imagen de la copia y el reverso el de
 * Scryfall: así voltear nunca deja la carta en blanco.
 */
export function stageImages<F extends StageFace>(
  detail: { lang: string; flippable: boolean; faces: F[] } | null,
  item: { lang: string; imageNormal: string | null },
): F[] | null {
  if (!detail?.flippable) return null;
  const own = detail.lang === item.lang || item.lang === "en";
  return detail.faces.map((f, i) => (i === 0 && !own ? { ...f, imageNormal: item.imageNormal, imageLarge: null } : f));
}
