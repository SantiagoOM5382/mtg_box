"use client";

import { useEffect, useState } from "react";
import { Avatar } from "./Avatar";
import { ContactButton } from "./ContactButton";

/**
 * Píldora flotante centrada arriba con el jugador y "Contactar". Aparece cuando la cabecera del
 * perfil (el elemento `watchId`) sale de la pantalla. El avatar va en una ficha redonda con borde de
 * latón, como un contador sobre la mesa. Va bajo la cabecera (h-16): encima tapaba el logo y "Crear
 * cuenta" en móvil, y con sesión iniciada los enlaces de la cabecera también en escritorio.
 */
export function StickyProfileBar({
  watchId,
  name,
  handle,
  contactUrl,
  avatarUrl,
}: {
  watchId: string;
  name: string;
  handle: string;
  contactUrl: string | null;
  avatarUrl: string | null;
}) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = document.getElementById(watchId);
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(el);
    return () => io.disconnect();
  }, [watchId]);

  return (
    <div
      aria-hidden={!visible}
      inert={!visible}
      className={`pointer-events-none fixed inset-x-0 top-[4.5rem] z-40 flex justify-center px-3 motion-safe:transition-[opacity,translate] motion-safe:duration-300 motion-safe:ease-out ${
        visible ? "translate-y-0 opacity-100" : "-translate-y-4 opacity-0"
      }`}
    >
      <div className="pointer-events-auto flex max-w-full items-center gap-3 rounded-full bg-felt-deep/85 py-1.5 pl-1.5 pr-1.5 shadow-[0_10px_30px_rgb(0_0_0/0.55),0_0_0_1px_rgb(212_174_90/0.35)] backdrop-blur-md">
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          title="Volver arriba"
          className="flex min-h-11 min-w-0 items-center gap-2.5 rounded-full pr-2 text-left focus-visible:outline-2 focus-visible:outline-brass"
        >
          <Avatar url={avatarUrl} name={name} size="md" />
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-display text-lg leading-tight">{name}</span>
            <span className="truncate text-xs text-muted">@{handle}</span>
          </span>
        </button>
        {contactUrl && (
          <ContactButton
            contactUrl={contactUrl}
            label="Contactar"
            className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-brass px-5 font-medium text-brass-ink hover:bg-brass-strong"
          />
        )}
      </div>
    </div>
  );
}
