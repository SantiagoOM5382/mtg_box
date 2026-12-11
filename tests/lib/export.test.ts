import { randomUUID } from "node:crypto";
import ExcelJS from "exceljs";
import { beforeEach, describe, expect, it } from "vitest";
import { users } from "@/db/schema";
import { addToCollection, listCollection, setForTrade } from "@/lib/collection";
import { addToDeck, createDeck } from "@/lib/decks";
import { buildExport } from "@/lib/export";
import type { CardData } from "@/lib/scryfall";
import { db, resetDb } from "../setup-db";

function card(over: Partial<CardData>): CardData {
  return {
    scryfallId: randomUUID(), oracleId: randomUUID(), name: "Carta", setCode: "m11", setName: "Magic 2011",
    collectorNumber: "1", rarity: "common", colors: [], colorIdentity: [], typeLine: "Instant", manaValue: 1,
    finishes: ["nonfoil", "foil"], imageSmall: null, imageNormal: null, priceUsd: null, priceUsdFoil: null,
    releasedAt: null, oracleText: null, legalities: {}, ...over,
  };
}

async function read(buf: Buffer) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as unknown as ArrayBuffer);
  return wb;
}

describe("buildExport", () => {
  beforeEach(resetDb);

  it("arma la hoja Colección sin imágenes, con los datos para armar mazos, y la hoja Mazos", async () => {
    const [u] = await db.insert(users).values({ email: "a@a.com", passwordHash: "x" }).returning();
    const bolt = card({
      name: "Lightning Bolt", collectorNumber: "149", rarity: "common", priceUsd: "2.00",
      oracleText: "Lightning Bolt deals 3 damage to any target.", colors: ["R"], colorIdentity: ["R"],
      manaValue: 1, legalities: { commander: "legal", standard: "not_legal" },
      imageNormal: "https://cards.scryfall.io/normal/front/bolt.jpg",
    });
    await addToCollection(u.id, bolt, { finish: "nonfoil", condition: "NM", quantity: 4 });
    await addToCollection(u.id, card({ name: "Opt" }), { finish: "foil", condition: "LP", quantity: 1, language: "es" });
    const e1 = (await listCollection(u.id, {})).find((r) => r.name === "Lightning Bolt")!.id;
    const d1 = await createDeck(u.id, "Mazo 1", "standard");
    const d2 = await createDeck(u.id, "Mazo 2", "commander");
    await addToDeck(u.id, d1, e1, "main", 2);
    await addToDeck(u.id, d1, e1, "side", 1);
    await addToDeck(u.id, d2, e1, "main", 1);
    await setForTrade(u.id, e1, true);

    const wb = await read(await buildExport(u.id));
    const ws = wb.getWorksheet("Colección")!;
    const header = (ws.getRow(1).values as unknown[]).slice(1) as string[];
    expect(header).toEqual([
      "Nombre", "Nombre impreso", "Texto", "Tipo", "Valor de maná", "Colores", "Identidad de color",
      "Expansión", "Número", "Rareza", "Acabado", "Estado", "Idioma", "Cantidad", "Libres", "Mazos",
      "Para cambio o venta", "Legal en Commander", "Legal en Standard", "Precio unitario USD", "Total USD", "Scryfall ID",
    ]);
    expect(ws.rowCount).toBe(3);
    const cell = (row: number, col: string) => ws.getRow(row).getCell(header.indexOf(col) + 1).value;
    // Sin fórmulas ni enlaces: solo texto y números que cualquiera (o Claude) puede leer.
    ws.eachRow((r) => r.eachCell((c) => expect(typeof c.value === "object" && c.value !== null).toBe(false)));

    expect(cell(2, "Nombre")).toBe("Lightning Bolt");
    expect(cell(2, "Texto")).toBe("Lightning Bolt deals 3 damage to any target.");
    expect(cell(2, "Valor de maná")).toBe(1);
    expect(cell(2, "Colores")).toBe("R");
    expect(cell(2, "Identidad de color")).toBe("R");
    expect(cell(2, "Expansión")).toBe("Magic 2011 (M11)");
    expect(cell(2, "Acabado")).toBe("Normal");
    expect(cell(2, "Cantidad")).toBe(4);
    expect(cell(2, "Libres")).toBe(0);
    expect(cell(2, "Mazos")).toBe("Mazo 1 (3), Mazo 2 (1)");
    expect(cell(2, "Para cambio o venta")).toBe("Sí");
    expect(cell(3, "Para cambio o venta")).toBe("");
    expect(cell(2, "Legal en Commander")).toBe("Sí");
    expect(cell(2, "Legal en Standard")).toBe("No");
    expect(cell(2, "Precio unitario USD")).toBe(2);
    expect(cell(2, "Total USD")).toBe(8);
    expect(cell(2, "Scryfall ID")).toBe(bolt.scryfallId);

    expect(cell(3, "Idioma")).toBe("Español");
    expect(cell(3, "Colores")).toBe("Incolora");
    expect(cell(3, "Mazos")).toBe("");
    expect(cell(3, "Legal en Commander")).toBe("");
    expect(cell(3, "Precio unitario USD")).toBeNull();

    const decksWs = wb.getWorksheet("Mazos")!;
    expect((decksWs.getRow(1).values as unknown[]).slice(1, 6)).toEqual(["Mazo", "Formato", "Zona", "Cantidad", "Carta"]);
    const rows = [2, 3, 4].map((i) => (decksWs.getRow(i).values as unknown[]).slice(1, 5));
    expect(rows).toEqual([
      ["Mazo 1", "Standard", "Principal", 2],
      ["Mazo 1", "Standard", "Banquillo", 1],
      ["Mazo 2", "Commander", "Principal", 1],
    ]);
  });

  it("sin cartas devuelve las hojas solo con encabezados", async () => {
    const [u] = await db.insert(users).values({ email: "b@b.com", passwordHash: "x" }).returning();
    const wb = await read(await buildExport(u.id));
    expect(wb.getWorksheet("Colección")!.rowCount).toBe(1);
    expect(wb.getWorksheet("Mazos")!.rowCount).toBe(1);
  });
});
