export default function Loading() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <p className="sr-only" aria-live="polite">
        Cargando las cartas de la expansión…
      </p>
      <div className="h-11 w-44 animate-pulse rounded-md bg-surface/60 motion-reduce:animate-none" />
      <div className="h-52 animate-pulse rounded-2xl border border-line bg-surface/60 motion-reduce:animate-none" />
      <ul className="grid grid-cols-3 gap-x-3 gap-y-6 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8">
        {Array.from({ length: 16 }, (_, i) => (
          <li key={i} className="flex flex-col gap-2">
            <span className="block aspect-[63/88] animate-pulse rounded-[4.75%/3.4%] bg-surface/70 motion-reduce:animate-none" />
            <span className="block h-3 w-3/4 animate-pulse rounded bg-surface/70 motion-reduce:animate-none" />
          </li>
        ))}
      </ul>
    </div>
  );
}
