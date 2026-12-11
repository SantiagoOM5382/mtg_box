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
    <div className="flex flex-col gap-2">
      <h1 className="font-display text-3xl font-medium">Agregar cartas</h1>
      <AddCardFlow initialName={name} />
    </div>
  );
}
