"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/collection", label: "Mi colección" },
  { href: "/sets", label: "Expansiones" },
  { href: "/decks", label: "Mazos" },
  { href: "/add", label: "Agregar cartas" },
];

export function NavLinks() {
  const path = usePathname();
  return (
    <nav aria-label="Principal" className="order-last flex w-full flex-wrap gap-1 sm:order-none sm:w-auto">
      {LINKS.map((l) => {
        const active = path.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-11 items-center whitespace-nowrap rounded-md px-2.5 sm:px-3 ${
              active ? "bg-raised text-ink" : "text-muted hover:text-ink"
            }`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
