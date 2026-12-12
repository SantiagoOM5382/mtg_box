import Image from "next/image";

type Props = {
  src: string | null;
  alt: string;
  /** Nombre que se muestra si no hay imagen. */
  name: string;
  foil?: boolean;
  sizes?: string;
  priority?: boolean;
  className?: string;
};

/**
 * Una carta como objeto físico: proporción real (63 × 88 mm), esquinas redondeadas y sombra sobre el tapete.
 * La imagen de Scryfall se muestra completa, sin recortar el marco.
 */
export function CardImage({
  src,
  alt,
  name,
  foil = false,
  sizes = "(min-width: 1536px) 200px, (min-width: 1024px) 18vw, (min-width: 640px) 30vw, 45vw",
  priority = false,
  className = "",
}: Props) {
  return (
    <span
      className={`relative block aspect-[63/88] w-full overflow-hidden rounded-[4.75%/3.4%] bg-surface shadow-card ${className}`}
    >
      {src ? (
        <Image
          src={src}
          alt={alt}
          width={488}
          height={680}
          sizes={sizes}
          priority={priority}
          className="size-full object-cover"
        />
      ) : (
        <span className="flex size-full items-center justify-center border border-line p-3 text-center font-display text-lg text-muted">
          {name}
        </span>
      )}
      {foil && <span aria-hidden="true" className="foil-sheen" />}
    </span>
  );
}
