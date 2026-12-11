import Link from "next/link";
import { auth } from "@/auth";
import { getProfile } from "@/lib/profile";
import { resolvedAvatar } from "@/lib/public";
import { logoutAction } from "../(auth)/actions";
import { NavLinks } from "./NavLinks";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  const who = session?.user?.name || session?.user?.email;
  const userId = session?.user?.id;
  const [profile, avatarUrl] = userId
    ? await Promise.all([getProfile(userId), resolvedAvatar(userId)]).catch((e) => {
        console.error("No se pudo leer el perfil para el menú", e);
        return [null, null] as const;
      })
    : [null, null];

  return (
    <>
      <header className="border-b border-line bg-felt-deep/80">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link href="/collection" className="font-display text-2xl font-bold text-brass">
            Gabinete
          </Link>
          <NavLinks avatarUrl={avatarUrl} name={profile?.name || profile?.handle || who || "?"} />
          <div className="ml-auto flex items-center gap-3">
            {who && <span className="hidden text-muted sm:inline">{who}</span>}
            <form action={logoutAction}>
              <button
                type="submit"
                className="min-h-11 rounded-md px-3 text-muted hover:bg-raised hover:text-ink"
              >
                Salir
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">{children}</main>
    </>
  );
}
