import Image from "next/image";
import Link from "next/link";
import { randomArt } from "@/lib/art";

export const dynamic = "force-dynamic";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const art = await randomArt().catch(() => null);
  return (
    <main className="grid flex-1 lg:min-h-dvh lg:grid-cols-[minmax(0,1.15fr)_minmax(26rem,1fr)]">
      <div className="relative h-40 overflow-hidden bg-felt-deep bg-lamp lg:h-auto">
        {art && (
          <Image src={art.url} alt="" fill priority sizes="(min-width: 1024px) 55vw, 100vw" className="object-cover" />
        )}
        <span
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-felt-night/70 via-transparent to-felt-night/90 lg:bg-gradient-to-r lg:from-transparent lg:via-felt-night/10 lg:to-felt-night/70"
        />
        <Link
          href="/"
          className="absolute left-4 top-4 font-display text-3xl font-bold text-brass drop-shadow lg:left-8 lg:top-8"
        >
          Gabinete
        </Link>
        {art && (
          <p className="absolute bottom-3 left-4 text-xs text-ink/75 drop-shadow lg:bottom-6 lg:left-auto lg:right-8">
            Arte de {art.name}
          </p>
        )}
      </div>
      <div className="flex items-start justify-center px-4 py-8 lg:items-center lg:px-12 lg:py-10">
        <div className="w-full max-w-sm rounded-2xl border border-line bg-surface/70 p-6 shadow-float sm:p-8">
          {children}
        </div>
      </div>
    </main>
  );
}
