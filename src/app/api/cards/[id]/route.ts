import { isCardLang } from "@/lib/card-detail";
import { isUuid } from "@/lib/routes";
import { getCardDetail, ScryfallError } from "@/lib/scryfall";

/** Detalle público de una carta (Scryfall) para la ficha; `?lang=es` suma el texto impreso en ese idioma. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const lang = new URL(req.url).searchParams.get("lang") ?? "en";
  if (!isUuid(id) || !isCardLang(lang)) {
    return Response.json({ error: "Carta inválida." }, { status: 400 });
  }
  try {
    const detail = await getCardDetail(id, lang);
    if (!detail) return Response.json({ error: "No encontramos esa carta." }, { status: 404 });
    return Response.json(detail, { headers: { "Cache-Control": "public, max-age=86400" } });
  } catch (e) {
    const status = e instanceof ScryfallError ? 502 : 500;
    return Response.json({ error: "Scryfall no responde, intenta de nuevo." }, { status });
  }
}
