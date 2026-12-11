/** Símbolo de la expansión (SVG de Scryfall) pintado con el color del texto. */
export function SetIcon({ code, className = "size-6" }: { code: string; className?: string }) {
  const url = `https://svgs.scryfall.io/sets/${encodeURIComponent(code)}.svg`;
  return (
    <span
      aria-hidden
      className={`inline-block shrink-0 bg-current ${className}`}
      style={{
        maskImage: `url(${url})`,
        WebkitMaskImage: `url(${url})`,
        maskSize: "contain",
        WebkitMaskSize: "contain",
        maskRepeat: "no-repeat",
        WebkitMaskRepeat: "no-repeat",
        maskPosition: "center",
        WebkitMaskPosition: "center",
      }}
    />
  );
}
