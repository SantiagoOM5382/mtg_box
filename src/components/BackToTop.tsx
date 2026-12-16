"use client";

import { useEffect, useState } from "react";
import { IconArrowUp } from "@/components/icons";

/** Aparece tras bajar ~1,5 pantallas y sube al inicio. En móvil queda por encima de la barra inferior. */
export function BackToTop() {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      setShown(window.scrollY > window.innerHeight * 1.5);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  function toTop() {
    // Antes de subir, el foco pasa al primer enlace de la página: si se quedara en este botón, Chrome corta
    // el desplazamiento suave en el momento en que el botón se oculta (a 1,5 pantallas del inicio).
    document.querySelector<HTMLElement>("a[href]")?.focus({ preventScroll: true });
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  }

  return (
    <button
      type="button"
      onClick={toTop}
      aria-label="Volver arriba"
      title="Volver arriba"
      hidden={!shown}
      className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-30 inline-flex size-12 items-center justify-center rounded-full border border-brass/50 bg-felt-deep/95 text-brass shadow-float backdrop-blur-md transition-colors hover:border-brass hover:bg-raised hover:text-ink sm:bottom-6 sm:right-6 motion-safe:animate-[rise_300ms_var(--ease-out-expo)_both]"
    >
      <IconArrowUp className="size-5" />
    </button>
  );
}
