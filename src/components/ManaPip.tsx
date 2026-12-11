import type { ColorFilter } from "@/lib/filters";

const PIP_STYLE: Record<ColorFilter, string> = {
  W: "bg-mana-w text-brass-ink",
  U: "bg-mana-u text-white",
  B: "bg-mana-b text-white",
  R: "bg-mana-r text-white",
  G: "bg-mana-g text-white",
  C: "bg-mana-c text-brass-ink",
  M: "bg-[conic-gradient(var(--color-mana-w),var(--color-mana-u),var(--color-mana-b),var(--color-mana-r),var(--color-mana-g),var(--color-mana-w))] text-white [text-shadow:0_0_3px_#000]",
};

/** Ficha redonda de maná. `size` en clases de Tailwind. */
export function ManaPip({ color, className = "size-7 text-sm" }: { color: ColorFilter; className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold shadow-[inset_0_-2px_0_rgb(0_0_0/0.25)] ${PIP_STYLE[color]} ${className}`}
    >
      {color}
    </span>
  );
}
