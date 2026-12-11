"use client";

import { Button } from "@/components/ui";

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-center gap-4 py-20 text-center">
      <h1 className="font-display text-2xl font-medium">No se pudo cargar esta página</h1>
      <p className="text-muted">Puede ser la conexión o la base de datos. Vuelve a intentarlo en unos segundos.</p>
      <Button onClick={reset}>Reintentar</Button>
    </div>
  );
}
