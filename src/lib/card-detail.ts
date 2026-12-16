/** Detalle completo de una carta para la ficha. Tipos y mapeo puros: se pueden importar desde el cliente. */

export type CardFace = {
  name: string;
  printedName: string | null;
  manaCost: string | null;
  typeLine: string | null;
  printedTypeLine: string | null;
  oracleText: string | null;
  printedText: string | null;
  flavorText: string | null;
  power: string | null;
  toughness: string | null;
  loyalty: string | null;
  defense: string | null;
  imageLarge: string | null;
  imageNormal: string | null;
  artCrop: string | null;
};

export type CardDetail = {
  scryfallId: string;
  /** Idioma de los textos impresos (el de la copia si Scryfall tiene esa edición; si no, "en"). */
  lang: string;
  layout: string;
  faces: CardFace[];
  /** Cada cara tiene su propia imagen: la ficha ofrece "Voltear". */
  flippable: boolean;
  setCode: string;
  setName: string;
  collectorNumber: string;
  rarity: string;
  artist: string | null;
  releasedAt: string | null;
  legalities: Record<string, string>;
  prices: Prices;
  scryfallUri: string | null;
  /** El texto impreso salió de otra edición de la carta (la copia no existe en ese idioma); null si no. */
  textSource: { setCode: string; setName: string } | null;
};

type Images = { large?: string; normal?: string; art_crop?: string };
type RawFace = {
  name?: string;
  printed_name?: string;
  mana_cost?: string;
  type_line?: string;
  printed_type_line?: string;
  oracle_text?: string;
  printed_text?: string;
  flavor_text?: string;
  power?: string;
  toughness?: string;
  loyalty?: string;
  defense?: string;
  artist?: string;
  image_uris?: Images;
};
type Raw = RawFace & {
  id: string;
  lang?: string;
  layout?: string;
  set: string;
  set_name: string;
  collector_number: string;
  rarity: string;
  released_at?: string;
  legalities?: Record<string, string>;
  prices?: Record<string, string | null>;
  scryfall_uri?: string;
  image_status?: string;
  card_faces?: RawFace[];
};

const n = (v: string | undefined | null) => v ?? null;

/** Una imagen localizada "placeholder"/"missing" es la inglesa con un sello: no sirve. */
function realImages(raw: Raw | null): boolean {
  return !!raw && raw.image_status !== "placeholder" && raw.image_status !== "missing";
}

/**
 * Une la carta en inglés (`raw`) con su edición en el idioma de la copia (`localized`, o null): de la
 * localizada salen nombre, tipo y texto impresos, y sus imágenes si son reales.
 */
export function mapCardDetail(raw: unknown, localized: unknown | null): CardDetail {
  const c = raw as Raw;
  const l = (localized as Raw | null) ?? null;
  const baseFaces: RawFace[] = c.card_faces?.length ? c.card_faces : [c];
  const locFaces: RawFace[] = l ? (l.card_faces?.length ? l.card_faces : [l]) : [];
  // Texto de otra edición: sirve su texto, pero sus imágenes no son las de la copia.
  const otherPrint = !!l && (l.set !== c.set || l.collector_number !== c.collector_number);
  const useLocImages = realImages(l) && !otherPrint;
  const flippable = baseFaces.length > 1 && baseFaces.every((f) => f.image_uris);

  const faces = baseFaces.map((f, i): CardFace => {
    const lf = locFaces[i];
    const img =
      (useLocImages ? (lf?.image_uris ?? (flippable ? undefined : l?.image_uris)) : undefined) ??
      f.image_uris ??
      c.image_uris;
    return {
      name: f.name ?? c.name ?? "",
      printedName: n(lf?.printed_name),
      manaCost: n(f.mana_cost) || null,
      typeLine: n(f.type_line),
      printedTypeLine: n(lf?.printed_type_line),
      oracleText: n(f.oracle_text),
      printedText: n(lf?.printed_text),
      flavorText: n(lf?.flavor_text ?? f.flavor_text),
      power: n(f.power),
      toughness: n(f.toughness),
      loyalty: n(f.loyalty),
      defense: n(f.defense),
      imageLarge: n(img?.large),
      imageNormal: n(img?.normal),
      artCrop: n(img?.art_crop),
    };
  });

  return {
    scryfallId: c.id,
    lang: l?.lang ?? "en",
    layout: c.layout ?? "normal",
    faces,
    flippable,
    setCode: c.set,
    setName: c.set_name,
    collectorNumber: c.collector_number,
    rarity: c.rarity,
    artist: n(c.artist ?? baseFaces[0]?.artist),
    releasedAt: n(c.released_at),
    legalities: c.legalities ?? {},
    prices: { usd: c.prices?.usd ?? null, usdFoil: c.prices?.usd_foil ?? null, usdEtched: c.prices?.usd_etched ?? null },
    scryfallUri: n(c.scryfall_uri),
    textSource: otherPrint && l ? { setCode: l.set, setName: l.set_name } : null,
  };
}

/** Idiomas que la app guarda; igual a LANGUAGES de la BD (aquí sin importarla, para seguir siendo pura). */
export const CARD_LANGS: readonly string[] = ["en", "es", "fr", "de", "it", "pt", "ja", "ko", "ru", "zhs", "zht"];

/** Solo los idiomas que la app guarda: evita pedir a Scryfall idiomas inventados. */
export function isCardLang(lang: string): boolean {
  return CARD_LANGS.includes(lang);
}

export type Prices = { usd: string | null; usdFoil: string | null; usdEtched: string | null };

/** Precio de referencia según el acabado de la copia; etched cae al foil si Scryfall no lo trae. */
export function priceFor(p: Prices, finish: string): string | null {
  if (finish === "nonfoil") return p.usd;
  if (finish === "etched") return p.usdEtched ?? p.usdFoil;
  return p.usdFoil ?? p.usdEtched;
}
