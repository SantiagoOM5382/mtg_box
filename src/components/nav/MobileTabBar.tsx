"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconCollection, IconDeck, IconPlus, IconSets, IconUser } from "@/components/icons";

const TABS = [
  { href: "/collection", label: "Colección", Icon: IconCollection },
  { href: "/sets", label: "Expansiones", Icon: IconSets },
  { href: "/add", label: "Agregar", Icon: IconPlus },
  { href: "/decks", label: "Mazos", Icon: IconDeck },
  { href: "/perfil", label: "Perfil", Icon: IconUser },
];

/** Barra inferior del celular: cinco destinos, con "Agregar" como botón central de latón. */
export function MobileTabBar() {
  const path = usePathname();
  return (
    <nav
      aria-label="Navegación principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-felt-deep/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md sm:hidden"
    >
      <ul className="grid grid-cols-5">
        {TABS.map(({ href, label, Icon }) => {
          const active = path.startsWith(href);
          const add = href === "/add";
          return (
            <li key={href} className="flex justify-center">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-16 w-full flex-col items-center justify-center gap-1 text-xs font-medium ${
                  active ? "text-brass-strong" : "text-muted"
                }`}
              >
                {add ? (
                  <span
                    className={`-mt-6 flex size-13 items-center justify-center rounded-full bg-brass text-brass-ink shadow-float ring-4 ring-felt-deep ${
                      active ? "bg-brass-strong" : ""
                    }`}
                  >
                    <Icon className="size-6" strokeWidth={2.25} />
                  </span>
                ) : (
                  <Icon className="size-6" />
                )}
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
