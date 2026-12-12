"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconPlus } from "@/components/icons";

const LINKS = [
  { href: "/collection", label: "Mi colección" },
  { href: "/sets", label: "Expansiones" },
  { href: "/decks", label: "Mazos" },
];

/** Navegación de escritorio; en el celular la reemplaza la barra inferior. */
export function NavLinks() {
  const path = usePathname();
  return (
    <nav aria-label="Principal" className="hidden items-center gap-1 sm:flex">
      {LINKS.map((l) => {
        const active = path.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`relative flex min-h-11 items-center whitespace-nowrap px-3 transition-colors ${
              active ? "text-ink" : "text-muted hover:text-ink"
            }`}
          >
            {l.label}
            {active && <span aria-hidden="true" className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-brass" />}
          </Link>
        );
      })}
      <Link
        href="/add"
        aria-current={path.startsWith("/add") ? "page" : undefined}
        className="ml-2 flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-full border border-brass/50 px-4 text-sm font-medium text-brass-strong transition-colors hover:bg-brass hover:text-brass-ink aria-[current=page]:bg-brass aria-[current=page]:text-brass-ink"
      >
        <IconPlus className="size-4" strokeWidth={2.25} />
        Agregar cartas
      </Link>
    </nav>
  );
}
