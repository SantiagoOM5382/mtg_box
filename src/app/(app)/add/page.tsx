import { AddCardFlow } from "./AddCardFlow";

export const metadata = { title: "Agregar cartas — Gabinete" };

export default async function AddPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = (await searchParams).name;
  const name = (Array.isArray(raw) ? raw[0] : raw)?.trim().slice(0, 200) || undefined;
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-4xl font-medium">Agregar cartas</h1>
        <p className="mt-1 text-muted">Busca la carta, toca la edición que tienes y guárdala en tu gabinete.</p>
      </div>
      <AddCardFlow initialName={name} />
    </div>
  );
}
