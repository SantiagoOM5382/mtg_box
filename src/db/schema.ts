import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const FINISHES = ["nonfoil", "foil", "etched"] as const;
export type Finish = (typeof FINISHES)[number];

export const CONDITIONS = ["NM", "LP", "MP", "HP", "DMG"] as const;
export type Condition = (typeof CONDITIONS)[number];

/** Idiomas en que se imprime Magic (códigos de Scryfall). */
export const LANGUAGES = ["en", "es", "fr", "de", "it", "pt", "ja", "ko", "ru", "zhs", "zht"] as const;
export type Language = (typeof LANGUAGES)[number];

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: text("name"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  // Perfil público: apagado por defecto; el dueño decide qué se muestra.
  handle: text("handle").unique(),
  isPublic: boolean("is_public").notNull().default(false),
  formats: text("formats").array().notNull().default(sql`'{}'::text[]`),
  contactUrl: text("contact_url"),
  bio: text("bio"),
  showPrices: boolean("show_prices").notNull().default(false),
  // Avatar: recorte del arte de una carta elegida en Scryfall.
  avatarScryfallId: uuid("avatar_scryfall_id"),
  avatarUrl: text("avatar_url"),
  avatarName: text("avatar_name"),
  featuredDeckId: uuid("featured_deck_id").references((): AnyPgColumn => decks.id, { onDelete: "set null" }),
});

/** Caché local de impresiones de Scryfall (una fila por scryfall_id). */
export const cards = pgTable(
  "cards",
  {
    scryfallId: uuid("scryfall_id").primaryKey(),
    oracleId: uuid("oracle_id"),
    name: text("name").notNull(),
    setCode: text("set_code").notNull(),
    setName: text("set_name").notNull(),
    collectorNumber: text("collector_number").notNull(),
    rarity: text("rarity").notNull(),
    colors: text("colors").array().notNull().default(sql`'{}'::text[]`),
    colorIdentity: text("color_identity").array().notNull().default(sql`'{}'::text[]`),
    typeLine: text("type_line").notNull().default(""),
    manaValue: numeric("mana_value", { mode: "number" }).notNull().default(0),
    finishes: text("finishes").array().notNull().default(sql`'{}'::text[]`),
    imageSmall: text("image_small"),
    imageNormal: text("image_normal"),
    priceUsd: numeric("price_usd"),
    priceUsdFoil: numeric("price_usd_foil"),
    releasedAt: text("released_at"),
    oracleText: text("oracle_text"),
    legalities: jsonb("legalities").$type<Record<string, string>>(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("cards_name_idx").on(t.name), index("cards_set_idx").on(t.setCode)],
);

export const collectionEntries = pgTable(
  "collection_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    cardId: uuid("card_id")
      .notNull()
      .references(() => cards.scryfallId),
    finish: text("finish", { enum: FINISHES }).notNull().default("nonfoil"),
    condition: text("condition", { enum: CONDITIONS }).notNull().default("NM"),
    language: text("language").notNull().default("en"),
    quantity: integer("quantity").notNull(),
    // Datos de la edición en el idioma de la copia (si Scryfall la tiene); si no, se usan los de inglés.
    printedName: text("printed_name"),
    localImageSmall: text("local_image_small"),
    localImageNormal: text("local_image_normal"),
    // "La cambio / la vendo": se muestra destacada en el perfil público.
    forTrade: boolean("for_trade").notNull().default(false),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("collection_entries_unique_idx").on(
      t.userId,
      t.cardId,
      t.finish,
      t.condition,
      t.language,
    ),
    index("collection_entries_user_idx").on(t.userId),
    check("collection_entries_quantity_positive", sql`${t.quantity} > 0`),
    check("collection_entries_finish_valid", sql`${t.finish} in ('nonfoil','foil','etched')`),
    check("collection_entries_condition_valid", sql`${t.condition} in ('NM','LP','MP','HP','DMG')`),
  ],
);

export const DECK_FORMATS = ["commander", "standard"] as const;
export type DeckFormat = (typeof DECK_FORMATS)[number];

export const DECK_ZONES = ["commander", "main", "side"] as const;
export type DeckZone = (typeof DECK_ZONES)[number];

export const decks = pgTable(
  "decks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    format: text("format", { enum: DECK_FORMATS }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("decks_user_idx").on(t.userId),
    check("decks_format_valid", sql`${t.format} in ('commander','standard')`),
  ],
);

/** Copias físicas de la colección puestas en un mazo. */
export const deckCards = pgTable(
  "deck_cards",
  {
    deckId: uuid("deck_id")
      .notNull()
      .references(() => decks.id, { onDelete: "cascade" }),
    entryId: uuid("entry_id")
      .notNull()
      .references(() => collectionEntries.id, { onDelete: "cascade" }),
    zone: text("zone", { enum: DECK_ZONES }).notNull().default("main"),
    quantity: integer("quantity").notNull(),
  },
  (t) => [
    uniqueIndex("deck_cards_unique_idx").on(t.deckId, t.entryId, t.zone),
    index("deck_cards_entry_idx").on(t.entryId),
    check("deck_cards_quantity_positive", sql`${t.quantity} > 0`),
    check("deck_cards_zone_valid", sql`${t.zone} in ('commander','main','side')`),
  ],
);
