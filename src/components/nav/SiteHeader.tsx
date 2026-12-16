import Link from "next/link";
import { auth } from "@/auth";
import { getProfile } from "@/lib/profile";
import { resolvedAvatar } from "@/lib/public";
import { NavLinks } from "@/app/(app)/NavLinks";
import { buttonClass } from "@/components/ui";
import { AccountMenu } from "./AccountMenu";
import { MobileTabBar } from "./MobileTabBar";

/** Encabezado común de la app y de las páginas públicas; con sesión agrega la barra inferior del celular. */
export async function SiteHeader() {
  const session = await auth();
  const userId = session?.user?.id;
  const [profile, avatarUrl] = userId
    ? await Promise.all([getProfile(userId), resolvedAvatar(userId)]).catch((e) => {
        console.error("No se pudo leer el perfil para el menú", e);
        return [null, null] as const;
      })
    : [null, null];
  const email = session?.user?.email ?? null;
  const name = profile?.name || profile?.handle || session?.user?.name || email || "?";

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line/70 bg-felt-deep/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 sm:gap-4">
          <Link
            href={userId ? "/collection" : "/"}
            className="font-display text-xl font-bold tracking-tight text-brass sm:text-2xl transition-colors hover:text-brass-strong"
          >
            Gabinete
          </Link>
          {userId ? (
            <>
              <NavLinks />
              <div className="ml-auto flex items-center gap-1">
                <Link
                  href="/jugadores"
                  className="hidden min-h-11 items-center px-3 text-muted transition-colors hover:text-ink md:flex"
                >
                  Jugadores
                </Link>
                <AccountMenu
                  name={name}
                  email={email}
                  avatarUrl={avatarUrl}
                  handle={profile?.handle || null}
                  isPublic={profile?.isPublic ?? false}
                />
              </div>
            </>
          ) : (
            <>
              <nav aria-label="Principal" className="flex">
                <Link href="/jugadores" className="flex min-h-11 items-center px-2 sm:px-3 text-muted transition-colors hover:text-ink">
                  Jugadores
                </Link>
              </nav>
              <div className="ml-auto flex items-center gap-1">
                <Link href="/login" className="flex min-h-11 items-center px-2 text-muted sm:px-3 transition-colors hover:text-ink">
                  Entrar
                </Link>
                <Link href="/register" className={`${buttonClass("primary", "sm")} whitespace-nowrap`}>
                  Crear cuenta
                </Link>
              </div>
            </>
          )}
        </div>
      </header>
      {userId && <MobileTabBar />}
    </>
  );
}

/** Margen inferior del contenido para que la barra del celular no lo tape. */
export const mainClass = "mx-auto w-full max-w-7xl flex-1 px-4 pb-28 pt-6 sm:pb-12";
