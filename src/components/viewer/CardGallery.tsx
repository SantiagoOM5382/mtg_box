"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, type ReactNode, startTransition, useCallback, useContext, useMemo, useRef } from "react";
import { type ViewerItem, withCard } from "@/lib/viewer";
import { CardViewer } from "./CardViewer";

type Ctx = {
  openKey: string | null;
  open: (key: string) => void;
};

const GalleryContext = createContext<Ctx | null>(null);

export function useGallery(): Ctx {
  const ctx = useContext(GalleryContext);
  if (!ctx) throw new Error("ViewerTrigger va dentro de CardGallery");
  return ctx;
}

/**
 * Rejilla con ficha: la carta abierta vive en la URL (`?carta=<clave>`), así se puede compartir y el botón
 * Atrás la cierra. Una clave que no está en `items` se ignora (la página carga normal).
 */
export function CardGallery({ items, children }: { items: ViewerItem[]; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const requested = search.get("carta");
  const current = useMemo(() => items.find((i) => i.key === requested) ?? null, [items, requested]);
  // Si se abrió desde esta página, cerrar es volver atrás; si llegó por un enlace, se limpia la URL.
  const openedHere = useRef(false);

  const go = useCallback(
    (key: string | null, mode: "push" | "replace") => {
      const href = `${pathname}${withCard(search.toString(), key)}`;
      startTransition(() => {
        if (mode === "push") router.push(href, { scroll: false });
        else router.replace(href, { scroll: false });
      });
    },
    [pathname, router, search],
  );

  const open = useCallback(
    (key: string) => {
      openedHere.current = true;
      go(key, "push");
    },
    [go],
  );

  const close = useCallback(() => {
    if (openedHere.current) {
      openedHere.current = false;
      startTransition(() => router.back());
    } else {
      go(null, "replace");
    }
  }, [go, router]);

  const ctx = useMemo(() => ({ openKey: current?.key ?? null, open }), [current, open]);

  return (
    <GalleryContext.Provider value={ctx}>
      {children}
      {current && (
        <CardViewer
          item={current}
          keys={items.map((i) => i.key)}
          items={items}
          onNavigate={(key) => go(key, "replace")}
          onClose={close}
        />
      )}
    </GalleryContext.Provider>
  );
}
