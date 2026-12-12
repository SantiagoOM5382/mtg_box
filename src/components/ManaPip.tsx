import type { ColorFilter } from "@/lib/filters";
import { symbolUrl } from "@/lib/symbols";

/** Ficha redonda de maná con el símbolo oficial; "M" (multicolor) es una rueda con los cinco colores. */
export function ManaPip({ color, className = "size-7" }: { color: ColorFilter; className?: string }) {
  if (color === "M") {
    return (
      <span
        aria-hidden
        className={`inline-block shrink-0 rounded-full bg-[conic-gradient(var(--color-mana-w),var(--color-mana-u),var(--color-mana-b),var(--color-mana-r),var(--color-mana-g),var(--color-mana-w))] shadow-[inset_0_-2px_0_rgb(0_0_0/0.25)] ${className}`}
      />
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- SVG oficial diminuto de Scryfall
    <img
      src={symbolUrl(color)}
      alt=""
      aria-hidden
      className={`inline-block shrink-0 rounded-full drop-shadow-[0_1px_1px_rgb(0_0_0/0.5)] ${className}`}
    />
  );
}
