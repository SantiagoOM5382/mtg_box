import { auth } from "@/auth";
import { ScryfallError, searchPrints } from "@/lib/scryfall";

export async function GET(req: Request) {
  if (!(await auth())?.user) return Response.json({ error: "No autorizado" }, { status: 401 });
  const name = (new URL(req.url).searchParams.get("name") ?? "").trim();
  if (!name) return Response.json({ prints: [] });
  try {
    return Response.json({ prints: await searchPrints(name) });
  } catch (e) {
    const status = e instanceof ScryfallError ? 502 : 500;
    return Response.json({ error: "Scryfall no responde, intenta de nuevo." }, { status });
  }
}
