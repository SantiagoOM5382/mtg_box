import { auth } from "@/auth";
import { ensureCardDetails } from "@/lib/backfill";
import { buildExport } from "@/lib/export";

export async function GET() {
  const userId = (await auth())?.user?.id;
  if (!userId) return Response.json({ error: "No autorizado" }, { status: 401 });
  // El texto de las cartas viejas se completa desde Scryfall; si no responde, se exporta igual sin texto.
  await ensureCardDetails(userId).catch(() => 0);
  const body = await buildExport(userId);
  const day = new Date().toISOString().slice(0, 10);
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="mi-coleccion-${day}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
