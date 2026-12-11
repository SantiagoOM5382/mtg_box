const SIZE = {
  sm: "size-7 text-sm ring-1",
  md: "size-11 text-xl ring-2",
  lg: "size-16 text-2xl ring-2",
  xl: "size-24 text-4xl ring-[3px]",
} as const;

/**
 * Ficha redonda con borde de latón: el arte de una carta o, si no hay, la inicial del nombre.
 * Decorativa: el nombre siempre va al lado.
 */
export function Avatar({
  url,
  name,
  size,
  className = "",
}: {
  url: string | null | undefined;
  name: string;
  size: keyof typeof SIZE;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-felt font-display font-bold text-brass ring-brass ${SIZE[size]} ${className}`}
    >
      {/* La inicial queda detrás: si la imagen no carga, se sigue viendo. */}
      {name.trim().charAt(0).toUpperCase()}
      {url && (
        // eslint-disable-next-line @next/next/no-img-element -- recorte pequeño de Scryfall, sin optimizador
        <img
          src={url}
          alt=""
          loading={size === "xl" ? "eager" : "lazy"}
          className="absolute inset-0 size-full object-cover"
        />
      )}
    </span>
  );
}
