import ExcelJS from "exceljs";
import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { cards, collectionEntries, deckCards, decks } from "@/db/schema";
import { unitPrice } from "./collection";
import { allocationsByEntry } from "./decks";
import { FORMAT_LABEL, ZONE_LABEL } from "./deck-rules";
import { CONDITION_LABEL, FINISH_LABEL, LANGUAGE_LABEL, RARITY_LABEL } from "./format";

const BRASS = "FFD4AE5A";
const HEADER_FILL: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F2A2E" } };

/** Fila 1 en negrita sobre verde, congelada y con autofiltro. */
function styleHeader(ws: ExcelJS.Worksheet) {
  const row = ws.getRow(1);
  row.font = { bold: true, color: { argb: "FFFFFFFF" } };
  row.eachCell((c) => {
    c.fill = HEADER_FILL;
    c.border = { bottom: { style: "thin", color: { argb: BRASS } } };
  });
  row.height = 20;
  ws.views = [{ state: "frozen", ySplit: 1 }];
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: ws.columnCount } };
}

const money = (v: string | null) => (v == null ? null : Number(v));
const WUBRG = "WUBRG";
const colorCode = (c: string[]) =>
  c.length ? [...c].sort((a, b) => WUBRG.indexOf(a) - WUBRG.indexOf(b)).join("") : "Incolora";
const LEGALITY: Record<string, string> = { legal: "Sí", not_legal: "No", banned: "Prohibida", restricted: "Restringida" };
const legal = (l: Record<string, string> | null, format: string) => LEGALITY[l?.[format] ?? ""] ?? "";

/**
 * Exporta la colección del usuario a .xlsx, solo con texto y números (sin imágenes ni fórmulas) para que
 * se pueda leer en cualquier programa o pasársela a alguien que arme mazos: hoja "Colección" (una fila
 * por copia distinta, con texto, maná, colores, legalidad, cuántas hay, cuántas quedan libres y en qué
 * mazos están) y hoja "Mazos" (una fila por carta de cada mazo).
 */
export async function buildExport(userId: string): Promise<Buffer> {
  const [entries, allocations, deckRows] = await Promise.all([
    db
      .select({
        id: collectionEntries.id,
        quantity: collectionEntries.quantity,
        finish: collectionEntries.finish,
        condition: collectionEntries.condition,
        language: collectionEntries.language,
        printedName: collectionEntries.printedName,
        forTrade: collectionEntries.forTrade,
        name: cards.name,
        scryfallId: cards.scryfallId,
        oracleText: cards.oracleText,
        typeLine: cards.typeLine,
        manaValue: cards.manaValue,
        colors: cards.colors,
        colorIdentity: cards.colorIdentity,
        legalities: cards.legalities,
        setCode: cards.setCode,
        setName: cards.setName,
        collectorNumber: cards.collectorNumber,
        rarity: cards.rarity,
        unitPriceUsd: unitPrice,
      })
      .from(collectionEntries)
      .innerJoin(cards, eq(cards.scryfallId, collectionEntries.cardId))
      .where(eq(collectionEntries.userId, userId))
      .orderBy(asc(cards.name), asc(cards.setCode), asc(cards.collectorNumber)),
    allocationsByEntry(userId),
    db
      .select({
        deck: decks.name,
        format: decks.format,
        zone: deckCards.zone,
        quantity: deckCards.quantity,
        name: cards.name,
        printedName: collectionEntries.printedName,
        typeLine: cards.typeLine,
        setCode: cards.setCode,
        setName: cards.setName,
        collectorNumber: cards.collectorNumber,
        finish: collectionEntries.finish,
        condition: collectionEntries.condition,
        language: collectionEntries.language,
      })
      .from(deckCards)
      .innerJoin(decks, eq(decks.id, deckCards.deckId))
      .innerJoin(collectionEntries, eq(collectionEntries.id, deckCards.entryId))
      .innerJoin(cards, eq(cards.scryfallId, collectionEntries.cardId))
      .where(eq(decks.userId, userId))
      .orderBy(
        asc(decks.createdAt),
        asc(decks.name),
        sql`case ${deckCards.zone} when 'commander' then 0 when 'main' then 1 else 2 end`,
        asc(cards.name),
      ),
  ]);

  const wb = new ExcelJS.Workbook();
  wb.creator = "Gabinete MTG";
  wb.created = new Date();

  const ws = wb.addWorksheet("Colección");
  ws.columns = [
    { header: "Nombre", key: "name", width: 28 },
    { header: "Nombre impreso", key: "printedName", width: 24 },
    { header: "Texto", key: "text", width: 60 },
    { header: "Tipo", key: "type", width: 28 },
    { header: "Valor de maná", key: "mv", width: 9 },
    { header: "Colores", key: "colors", width: 10 },
    { header: "Identidad de color", key: "identity", width: 10 },
    { header: "Expansión", key: "set", width: 28 },
    { header: "Número", key: "number", width: 9 },
    { header: "Rareza", key: "rarity", width: 11 },
    { header: "Acabado", key: "finish", width: 11 },
    { header: "Estado", key: "condition", width: 16 },
    { header: "Idioma", key: "language", width: 12 },
    { header: "Cantidad", key: "quantity", width: 10 },
    { header: "Libres", key: "free", width: 9 },
    { header: "Mazos", key: "decks", width: 30 },
    { header: "Para cambio o venta", key: "trade", width: 11 },
    { header: "Legal en Commander", key: "edh", width: 11 },
    { header: "Legal en Standard", key: "std", width: 11 },
    { header: "Precio unitario USD", key: "unit", width: 12, style: { numFmt: '"$"#,##0.00' } },
    { header: "Total USD", key: "total", width: 12, style: { numFmt: '"$"#,##0.00' } },
    { header: "Scryfall ID", key: "id", width: 38 },
  ];
  for (const e of entries) {
    const alloc = allocations.get(e.id);
    const unit = money(e.unitPriceUsd);
    const row = ws.addRow({
      name: e.name,
      printedName: e.printedName ?? "",
      text: e.oracleText ?? "",
      type: e.typeLine,
      mv: e.manaValue,
      colors: colorCode(e.colors),
      identity: colorCode(e.colorIdentity),
      set: `${e.setName} (${e.setCode.toUpperCase()})`,
      number: e.collectorNumber,
      rarity: RARITY_LABEL[e.rarity] ?? e.rarity,
      finish: FINISH_LABEL[e.finish] ?? e.finish,
      condition: CONDITION_LABEL[e.condition] ?? e.condition,
      language: LANGUAGE_LABEL[e.language] ?? e.language,
      quantity: e.quantity,
      free: e.quantity - (alloc?.total ?? 0),
      decks: alloc ? alloc.decks.map((d) => `${d.name} (${d.quantity})`).join(", ") : "",
      trade: e.forTrade ? "Sí" : "",
      edh: legal(e.legalities, "commander"),
      std: legal(e.legalities, "standard"),
      unit,
      total: unit == null ? null : Math.round(unit * e.quantity * 100) / 100,
      id: e.scryfallId,
    });
    row.alignment = { vertical: "top", wrapText: true };
  }
  styleHeader(ws);

  const dw = wb.addWorksheet("Mazos");
  dw.columns = [
    { header: "Mazo", key: "deck", width: 24 },
    { header: "Formato", key: "format", width: 12 },
    { header: "Zona", key: "zone", width: 12 },
    { header: "Cantidad", key: "quantity", width: 10 },
    { header: "Carta", key: "name", width: 28 },
    { header: "Nombre impreso", key: "printedName", width: 24 },
    { header: "Tipo", key: "type", width: 28 },
    { header: "Expansión", key: "set", width: 28 },
    { header: "Número", key: "number", width: 9 },
    { header: "Acabado", key: "finish", width: 11 },
    { header: "Estado", key: "condition", width: 16 },
    { header: "Idioma", key: "language", width: 12 },
  ];
  for (const d of deckRows) {
    dw.addRow({
      deck: d.deck,
      format: FORMAT_LABEL[d.format],
      zone: ZONE_LABEL[d.zone],
      quantity: d.quantity,
      name: d.name,
      printedName: d.printedName ?? "",
      type: d.typeLine,
      set: `${d.setName} (${d.setCode.toUpperCase()})`,
      number: d.collectorNumber,
      finish: FINISH_LABEL[d.finish] ?? d.finish,
      condition: CONDITION_LABEL[d.condition] ?? d.condition,
      language: LANGUAGE_LABEL[d.language] ?? d.language,
    });
  }
  styleHeader(dw);

  return Buffer.from(await wb.xlsx.writeBuffer());
}
