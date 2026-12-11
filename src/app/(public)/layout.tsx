import Link from "next/link";
import { auth } from "@/auth";

const link = "flex min-h-11 items-center whitespace-nowrap rounded-md px-2.5 text-muted hover:text-ink sm:px-3";

/** Páginas que se ven sin sesión: perfiles públicos, directorio de jugadores e inicio. */
export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  return (
    <>
      <header className="border-b border-line bg-felt-deep/80">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
          <Link href={session ? "/collection" : "/"} className="font-display text-2xl font-bold text-brass">
            Gabinete
          </Link>
          <nav aria-label="Principal" className="flex flex-wrap gap-1">
            <Link href="/jugadores" className={link}>
              Jugadores
            </Link>
          </nav>
          <div className="ml-auto flex flex-wrap items-center gap-1">
            {session ? (
              <>
                <Link href="/collection" className={link}>
                  Mi colección
                </Link>
                <Link href="/perfil" className={link}>
                  Mi perfil
                </Link>
              </>
            ) : (
              <>
                <Link href="/login" className={link}>
                  Entrar
                </Link>
                <Link
                  href="/register"
                  className="flex min-h-11 items-center whitespace-nowrap rounded-md bg-brass px-4 font-medium text-brass-ink hover:bg-brass-strong"
                >
                  Crear cuenta
                </Link>
              </>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">{children}</main>
    </>
  );
}
