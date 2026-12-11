import { auth } from "@/auth";
import { autocomplete, ScryfallError } from "@/lib/scryfall";

export async function GET(req: Request) {
  if (!(await auth())?.user) return Response.json({ error: "No autorizado" }, { status: 401 });
  const q = new URL(req.url).searchParams.get("q") ?? "";
  try {
    return Response.json({ names: await autocomplete(q) });
  } catch (e) {
    const status = e instanceof ScryfallError ? 502 : 500;
    return Response.json({ error: "Scryfall no responde, intenta de nuevo." }, { status });
  }
}
