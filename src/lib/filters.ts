export const COLOR_FILTERS = ["W", "U", "B", "R", "G", "C", "M"] as const;
export type ColorFilter = (typeof COLOR_FILTERS)[number];

export const SORTS = ["name", "set", "qty", "price"] as const;
export type Sort = (typeof SORTS)[number];

export const RARITIES = ["common", "uncommon", "rare", "mythic", "special", "bonus"] as const;

export type CollectionFilters = {
  q?: string;
  colors?: ColorFilter[];
  set?: string;
  rarity?: string;
  type?: string;
  sort?: Sort;
  /** Solo las marcadas "La cambio / la vendo". */
  trade?: boolean;
};

type Params = Record<string, string | string[] | undefined>;

function first(v: string | string[] | undefined): string | undefined {
  const s = (Array.isArray(v) ? v[0] : v)?.trim();
  return s ? s : undefined;
}

export function parseFilters(params: Params): CollectionFilters {
  const colors = (first(params.colors) ?? "")
    .split(",")
    .map((c) => c.trim().toUpperCase())
    .filter((c): c is ColorFilter => (COLOR_FILTERS as readonly string[]).includes(c));
  const sort = first(params.sort);
  return {
    q: first(params.q),
    colors: colors.length ? [...new Set(colors)] : undefined,
    set: first(params.set)?.toLowerCase(),
    rarity: first(params.rarity)?.toLowerCase(),
    type: first(params.type),
    sort: (SORTS as readonly string[]).includes(sort ?? "") ? (sort as Sort) : "name",
    trade: first(params.trade) === "1" ? true : undefined,
  };
}
