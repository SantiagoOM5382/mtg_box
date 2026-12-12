"use client";

import { type ReactNode, ViewTransition } from "react";
import { useGallery } from "./CardGallery";

/**
 * Hace clicable una carta de la rejilla para abrir su ficha. Mientras la ficha está abierta, el nombre de la
 * transición pasa a la carta grande: así la carta "se levanta" de su lugar al abrir y vuelve al cerrar.
 */
export function ViewerTrigger({
  itemKey,
  label,
  children,
  className = "w-full",
}: {
  itemKey: string;
  label: string;
  children: ReactNode;
  className?: string;
}) {
  const { openKey, open } = useGallery();
  const isOpen = openKey === itemKey;
  return (
    <button
      type="button"
      onClick={() => open(itemKey)}
      aria-label={`Ver ${label} en grande`}
      aria-haspopup="dialog"
      className={`group block cursor-zoom-in rounded-[4.75%/3.4%] text-left transition-transform duration-300 ease-out-expo hover:-translate-y-1 focus-visible:-translate-y-1 ${className}`}
    >
      {isOpen ? children : <ViewTransition name={`carta-${cssSafe(itemKey)}`}>{children}</ViewTransition>}
    </button>
  );
}

/** Los nombres de view-transition deben ser identificadores CSS válidos. */
export function cssSafe(key: string): string {
  return key.replace(/[^a-zA-Z0-9_-]/g, "_");
}
