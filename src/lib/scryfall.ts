const API = "https://api.scryfall.com";
const HEADERS = { "User-Agent": "MTGCollection/0.1", Accept: "application/json" };
const MAX_PAGES = 3;

/** Datos de una impresión, con la forma de la tabla `cards`. */
export type CardData = {
  scryfallId: string;
  oracleId: string | null;
  name: string;
  setCode: string;
  setName: string;
  collectorNumber: string;
  rarity: string;
  colors: string[];
  colorIdentity: string[];
  typeLine: string;
  manaValue: number;
  finishes: string[];
  imageSmall: string | null;
  imageNormal: string | null;
  priceUsd: string | null;
  priceUsdFoil: string | null;
  releasedAt: string | null;
  /** Texto de reglas (las dos caras unidas con "//" si es de doble cara). */
  oracleText: string | null;
  /** Legalidad por formato, p. ej. { standard: "legal", commander: "not_legal" }. */
  legalities: Record<string, string>;
};

export class ScryfallError extends Error {
  constructor(public status: number, message = `Scryfall respondió ${status}`) {
    super(message);
    this.name = "ScryfallError";
  }
}

type RawFace = {
  colors?: string[];
  image_uris?: Record<string, string>;
  type_line?: string;
  oracle_id?: string;
  oracle_text?: string;
};
type RawCard = RawFace & {
  id: string;
  oracle_id?: string;
  name: string;
  set: string;
  set_name: string;
  collector_number: string;
  rarity: string;
  color_identity?: string[];
  cmc?: number;
  finishes?: string[];
  prices?: Record<string, string | null>;
  released_at?: string;
  legalities?: Record<string, string>;
  card_faces?: RawFace[];
};

const COLOR_ORDER = ["W", "U", "B", "R", "G"];

export function mapScryfallCard(raw: unknown): CardData {
  const c = raw as RawCard;
  const faces = c.card_faces ?? [];
  const images = c.image_uris ?? faces[0]?.image_uris;
  const colors =
    c.colors ??
    COLOR_ORDER.filter((col) => faces.some((f) => f.colors?.includes(col)));
  const prices = c.prices ?? {};
  return {
    scryfallId: c.id,
    oracleId: c.oracle_id ?? faces[0]?.oracle_id ?? null,
    name: c.name,
    setCode: c.set,
    setName: c.set_name,
    collectorNumber: c.collector_number,
    rarity: c.rarity,
    colors,
    colorIdentity: c.color_identity ?? [],
    typeLine: c.type_line ?? faces.map((f) => f.type_line).filter(Boolean).join(" // "),
    manaValue: c.cmc ?? 0,
    finishes: c.finishes ?? ["nonfoil"],
    imageSmall: images?.small ?? null,
    imageNormal: images?.normal ?? null,
    priceUsd: prices.usd ?? null,
    priceUsdFoil: prices.usd_foil ?? prices.usd_etched ?? null,
    releasedAt: c.released_at ?? null,
    oracleText:
      c.oracle_text ??
      (faces.some((f) => f.oracle_text) ? faces.map((f) => f.oracle_text ?? "").join("\n//\n") : null),
    legalities: c.legalities ?? {},
  };
}

async function request<T>(url: string, revalidate?: number): Promise<T | null> {
  let res: Response;
  try {
    res = await fetch(url, {
      headers: HEADERS,
      signal: AbortSignal.timeout(8000),
      ...(revalidate ? { next: { revalidate } } : {}),
    });
  } catch {
    throw new ScryfallError(0, "No se pudo conectar con Scryfall");
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new ScryfallError(res.status);
  try {
    return (await res.json()) as T;
  } catch {
    throw new ScryfallError(res.status, "Scryfall respondió algo inesperado");
  }
}

export async function autocomplete(q: string): Promise<string[]> {
  const term = q.trim();
  if (term.length < 2) return [];
  const body = await request<{ data: string[] }>(
    `${API}/cards/autocomplete?q=${encodeURIComponent(term)}`,
    3600,
  );
  return body?.data ?? [];
}

/** Todas las impresiones (en papel) de una carta, por nombre exacto. */
export async function searchPrints(name: string): Promise<CardData[]> {
  const q = `!"${name.replaceAll('"', "")}" game:paper`;
  return searchAll(`${API}/cards/search?q=${encodeURIComponent(q)}&unique=prints&order=released&dir=desc`);
}

async function searchAll(firstUrl: string, maxPages = MAX_PAGES): Promise<CardData[]> {
  let url: string | undefined = firstUrl;
  const out: CardData[] = [];
  for (let page = 0; url && page < maxPages; page++) {
    const body: { data: unknown[]; has_more?: boolean; next_page?: string } | null =
      await request(url, 86400);
    if (!body) break;
    out.push(...body.data.map(mapScryfallCard));
    url = body.has_more ? body.next_page : undefined;
  }
  return out;
}

export async function getCard(scryfallId: string): Promise<CardData> {
  const body = await request<unknown>(`${API}/cards/${encodeURIComponent(scryfallId)}`);
  if (!body) throw new ScryfallError(404, "Carta no encontrada en Scryfall");
  return mapScryfallCard(body);
}

export type SetInfo = {
  code: string;
  name: string;
  /** Tamaño del set principal; Scryfall no lo trae en muchos sets nuevos. */
  printedSize: number | null;
  releasedAt: string | null;
  iconSvg: string | null;
};

export async function getSet(code: string): Promise<SetInfo | null> {
  const raw = await request<{
    code: string;
    name: string;
    printed_size?: number | null;
    released_at?: string;
    icon_svg_uri?: string;
  }>(`${API}/sets/${encodeURIComponent(code)}`, 86400);
  if (!raw) return null;
  return {
    code: raw.code,
    name: raw.name,
    printedSize: raw.printed_size ?? null,
    releasedAt: raw.released_at ?? null,
    iconSvg: raw.icon_svg_uri ?? null,
  };
}

/**
 * Cartas del set principal: las que vienen en sobres, sin variantes "booster fun"
 * (arte extendido, showcase, sin borde). Si el set no viene en sobres, todas sus cartas.
 */
export async function getSetMainCards(code: string): Promise<CardData[]> {
  const search = (q: string) =>
    searchAll(`${API}/cards/search?q=${encodeURIComponent(q)}&unique=prints&order=set`, 8);
  const booster = await search(`set:${code} is:booster -is:boosterfun`);
  return booster.length ? booster : search(`set:${code}`);
}

export type LocalizedPrint = { printedName: string | null; imageSmall: string | null; imageNormal: string | null };

/** La misma edición en otro idioma (nombre impreso e imagen). null si Scryfall no la tiene. */
export async function getLocalizedPrint(
  setCode: string,
  collectorNumber: string,
  lang: string,
): Promise<LocalizedPrint | null> {
  const raw = await request<RawCard & { printed_name?: string; image_status?: string }>(
    `${API}/cards/${encodeURIComponent(setCode)}/${encodeURIComponent(collectorNumber)}/${encodeURIComponent(lang)}`,
    86400,
  );
  if (!raw) return null;
  const faces = raw.card_faces ?? [];
  // "placeholder"/"missing": Scryfall muestra la imagen en inglés con un sello "Localized Image Not Available".
  const realImage = raw.image_status !== "placeholder" && raw.image_status !== "missing";
  const images = realImage ? (raw.image_uris ?? faces[0]?.image_uris) : undefined;
  return {
    printedName: raw.printed_name ?? (faces[0] as { printed_name?: string } | undefined)?.printed_name ?? null,
    imageSmall: images?.small ?? null,
    imageNormal: images?.normal ?? null,
  };
}

/** Varias cartas por id en pocas llamadas (Scryfall acepta hasta 75 por pedido). */
export async function getCardsByIds(ids: string[]): Promise<CardData[]> {
  const out: CardData[] = [];
  for (let i = 0; i < ids.length; i += 75) {
    const chunk = ids.slice(i, i + 75);
    let res: Response;
    try {
      res = await fetch(`${API}/cards/collection`, {
        method: "POST",
        headers: { ...HEADERS, "Content-Type": "application/json" },
        body: JSON.stringify({ identifiers: chunk.map((id) => ({ id })) }),
        signal: AbortSignal.timeout(15000),
      });
    } catch {
      throw new ScryfallError(0, "No se pudo conectar con Scryfall");
    }
    if (!res.ok) throw new ScryfallError(res.status);
    const body = (await res.json()) as { data: unknown[] };
    out.push(...body.data.map(mapScryfallCard));
    if (i + 75 < ids.length) await new Promise((r) => setTimeout(r, 100)); // respeta el límite de Scryfall
  }
  return out;
}
