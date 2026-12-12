"use client";

import Link from "next/link";
import { logoutAction } from "@/app/(auth)/actions";
import { Avatar } from "@/components/Avatar";
import { IconExternal, IconUser } from "@/components/icons";

type Props = {
  name: string;
  email: string | null;
  avatarUrl: string | null;
  handle: string | null;
  isPublic: boolean;
};

const item =
  "flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-left text-ink transition-colors hover:bg-raised";

/** Cierra el menú al elegir un enlace: con navegación del cliente el popover seguiría abierto. */
function hideMenu() {
  document.getElementById("menu-cuenta")?.hidePopover();
}

/** Menú de cuenta: el avatar abre un popover nativo con el perfil y la salida. */
export function AccountMenu({ name, email, avatarUrl, handle, isPublic }: Props) {
  return (
    <>
      <button
        type="button"
        popoverTarget="menu-cuenta"
        aria-label="Cuenta"
        className="group flex min-h-11 items-center gap-2 rounded-full py-1 pl-1 pr-1 transition-colors hover:bg-raised sm:pr-3"
      >
        <Avatar url={avatarUrl} name={name} size="sm" className="size-8" />
        <span className="hidden max-w-36 truncate text-sm text-muted group-hover:text-ink sm:inline">{name}</span>
      </button>
      <div
        id="menu-cuenta"
        popover="auto"
        className="fixed inset-auto right-4 top-16 m-0 w-72 rounded-xl border border-line bg-felt-deep p-2 text-ink shadow-float backdrop:bg-transparent"
      >
        <div className="flex items-center gap-3 border-b border-line px-3 pb-3 pt-2">
          <Avatar url={avatarUrl} name={name} size="md" />
          <div className="min-w-0">
            <p className="truncate font-display text-lg leading-tight">{name}</p>
            {email && <p className="truncate text-sm text-muted">{email}</p>}
          </div>
        </div>
        <div className="flex flex-col gap-0.5 py-2">
          <Link href="/perfil" className={item} onClick={hideMenu}>
            <IconUser className="size-5 text-muted" />
            Mi perfil
          </Link>
          {isPublic && handle && (
            <Link href={`/u/${handle}`} className={item} onClick={hideMenu}>
              <IconExternal className="size-5 text-muted" />
              Ver mi perfil público
            </Link>
          )}
        </div>
        <form action={logoutAction} className="border-t border-line pt-2">
          <button type="submit" className={`${item} text-muted hover:text-ink`}>
            Salir
          </button>
        </form>
      </div>
    </>
  );
}
