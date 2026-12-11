const usd = new Intl.NumberFormat("es-CO", { style: "currency", currency: "USD", currencyDisplay: "symbol" });

export function formatUsd(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  const n = Number(value);
  return Number.isFinite(n) ? usd.format(n) : "—";
}

export const RARITY_LABEL: Record<string, string> = {
  common: "Común",
  uncommon: "Infrecuente",
  rare: "Rara",
  mythic: "Mítica",
  special: "Especial",
  bonus: "Bonus",
};

export const FINISH_LABEL: Record<string, string> = {
  nonfoil: "Normal",
  foil: "Foil",
  etched: "Etched",
};

export const CONDITION_LABEL: Record<string, string> = {
  NM: "Casi nueva (NM)",
  LP: "Poco jugada (LP)",
  MP: "Jugada (MP)",
  HP: "Muy jugada (HP)",
  DMG: "Dañada (DMG)",
};

export const COLOR_LABEL: Record<string, string> = {
  W: "Blanco",
  U: "Azul",
  B: "Negro",
  R: "Rojo",
  G: "Verde",
  C: "Incolora",
  M: "Multicolor",
};

export const LANGUAGE_LABEL: Record<string, string> = {
  en: "Inglés",
  es: "Español",
  fr: "Francés",
  de: "Alemán",
  it: "Italiano",
  pt: "Portugués",
  ja: "Japonés",
  ko: "Coreano",
  ru: "Ruso",
  zhs: "Chino simplificado",
  zht: "Chino tradicional",
};
