import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PlayerCard } from "@/components/PlayerCard";
import { buttonClass } from "@/components/ui";
import { listPlayers, showcaseCards } from "@/lib/public";

type Showcase = Awaited<ReturnType<typeof showcaseCards>>;

export default async function Home() {
  if ((await auth())?.user) redirect("/collection");
  const [fan, { players }] = await Promise.all([
    showcaseCards(7).catch(() => [] as Showcase),
    listPlayers({}).catch(() => ({ players: [], hasMore: false })),
  ]);

  return (
    <div className="flex flex-col gap-24 pb-8">
      <section className="grid items-center gap-10 pt-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-6 lg:pt-12">
        <div className="order-2 flex flex-col gap-6 lg:order-1">
          <h1 className="max-w-xl font-display text-5xl font-medium leading-[1.05] text-balance sm:text-6xl">
            Tu colección de Magic, en orden y a la vista.
          </h1>
          <p className="max-w-lg text-lg text-ink/80">
            Lleva la cuenta de cada carta (edición, foil, idioma), arma tus mazos con las copias que tienes y, si
            quieres, publica tu gabinete para que otros vean qué juegas y qué cambias.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/register" className={`${buttonClass("primary")} px-6 text-lg`}>
              Crear cuenta
            </Link>
            <Link href="/jugadores" className={buttonClass("quiet")}>
              Ver gabinetes públicos
            </Link>
          </div>
          <p className="text-sm text-muted">
            ¿Ya tienes cuenta?{" "}
            <Link href="/login" className="text-brass underline-offset-4 hover:underline">
              Entrar
            </Link>
          </p>
        </div>
        <Fan cards={fan} />
      </section>

      <section aria-labelledby="como" className="flex flex-col gap-8">
        <h2 id="como" className="font-display text-3xl font-medium">
          Así funciona
        </h2>
        <ol className="grid gap-5 md:grid-cols-3">
          <Step
            n={1}
            title="Registra lo que tienes"
            text="Busca la carta en inglés o en español, toca la edición y di cuántas copias, si es foil y en qué idioma."
          >
            <MiniRegister card={fan[0]} />
          </Step>
          <Step
            n={2}
            title="Mira lo que te falta"
            text="Cada expansión muestra cuántas cartas tienes del set y cuáles te faltan para completarlo."
          >
            <MiniMissing cards={fan.slice(1, 5)} />
          </Step>
          <Step
            n={3}
            title="Arma tus mazos"
            text="Commander o Standard, con las copias que de verdad tienes. Te avisa si algo no es legal."
          >
            <MiniDeck card={fan[2] ?? fan[0]} />
          </Step>
        </ol>
      </section>

      {players.length > 0 && (
        <section aria-labelledby="publicos" className="flex flex-col gap-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="publicos" className="font-display text-3xl font-medium">
              Gabinetes públicos
            </h2>
            <Link href="/jugadores" className="text-brass underline-offset-4 hover:underline">
              Ver todos los jugadores
            </Link>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {players.slice(0, 6).map((p) => (
              <li key={p.handle}>
                <PlayerCard player={p} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="border-t border-line pt-6 text-sm text-muted">
        Datos e imágenes de cartas: Scryfall. Magic: The Gathering es de Wizards of the Coast.
      </footer>
    </div>
  );
}

/** Abanico de cartas reales sobre la luz de la lámpara; se despliega una vez al cargar. */
function Fan({ cards }: { cards: Showcase }) {
  const n = cards.length;
  return (
    <div
      aria-hidden="true"
      className="relative order-1 flex h-64 items-end justify-center overflow-hidden rounded-3xl bg-lamp sm:h-80 lg:order-2 lg:h-[30rem] lg:overflow-visible"
    >
      {n === 0
        ? [-10, 0, 10].map((deg, i) => (
            <span
              key={deg}
              className="absolute bottom-6 aspect-[63/88] w-28 origin-[50%_120%] rounded-[4.75%/3.4%] border-2 border-dashed border-line sm:w-36 lg:bottom-10 lg:w-52"
              style={{ transform: `translateX(${(i - 1) * 40}%) rotate(${deg}deg)` }}
            />
          ))
        : cards.map((c, i) => {
            const t = n === 1 ? 0 : i / (n - 1) - 0.5; // −0,5 … 0,5
            return (
              <span
                key={c.scryfallId}
                className="absolute bottom-4 w-28 origin-[50%_130%] animate-[fan-in_600ms_var(--ease-out-expo)_both] sm:w-36 lg:bottom-12 lg:w-44 xl:w-48 motion-reduce:animate-none"
                style={{
                  transform: `translateX(${t * 180}%) translateY(${Math.abs(t) * 18}%) rotate(${t * 28}deg)`,
                  animationDelay: `${120 + i * 70}ms`,
                  zIndex: i,
                }}
              >
                <span className="relative block aspect-[63/88] overflow-hidden rounded-[4.75%/3.4%] shadow-card-lift">
                  <Image
                    src={c.imageNormal}
                    alt=""
                    fill
                    priority={i === Math.floor(n / 2)}
                    sizes="(min-width: 1280px) 192px, (min-width: 1024px) 176px, (min-width: 640px) 144px, 112px"
                    className="object-cover"
                  />
                </span>
              </span>
            );
          })}
    </div>
  );
}

function Step({ n, title, text, children }: { n: number; title: string; text: string; children: React.ReactNode }) {
  return (
    <li className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface/60">
      <div aria-hidden="true" className="flex h-44 items-center justify-center bg-felt-deep bg-lamp px-6">
        {children}
      </div>
      <div className="flex flex-col gap-1.5 p-5">
        <h3 className="flex items-baseline gap-2 font-display text-xl font-medium">
          <span className="tabular text-brass">{n}.</span>
          {title}
        </h3>
        <p className="text-muted">{text}</p>
      </div>
    </li>
  );
}

function Thumb({ card, className = "" }: { card?: Showcase[number]; className?: string }) {
  return (
    <span
      className={`relative block aspect-[63/88] shrink-0 overflow-hidden rounded-[4.75%/3.4%] bg-surface shadow-card ${className}`}
    >
      {card && <Image src={card.imageNormal} alt="" fill sizes="96px" className="object-cover" />}
    </span>
  );
}

/** Una carta con su pestaña de latón ×N y la insignia de foil, como en la colección. */
function MiniRegister({ card }: { card?: Showcase[number] }) {
  return (
    <span className="flex items-center gap-4">
      <span className="relative">
        <Thumb card={card} className="w-24" />
        <span className="absolute -right-1.5 top-[14%] rounded-l-md rounded-r-sm bg-brass px-1.5 py-0.5 font-display text-sm font-bold leading-none text-brass-ink shadow">
          ×3
        </span>
      </span>
      <span className="flex flex-col gap-1.5 text-sm">
        <span className="rounded-full bg-brass/15 px-2 py-0.5 text-xs text-brass-strong ring-1 ring-brass/40">Foil</span>
        <span className="rounded-full bg-raised/70 px-2 py-0.5 text-xs text-muted ring-1 ring-line">Español</span>
      </span>
    </span>
  );
}

/** Barra de avance de una expansión y cartas que faltan, atenuadas. */
function MiniMissing({ cards }: { cards: Showcase }) {
  return (
    <span className="flex w-full flex-col gap-3">
      <span className="flex items-baseline justify-between text-sm">
        <span>
          <strong className="tabular font-display text-xl text-brass">212</strong> de{" "}
          <strong className="tabular font-display text-xl">281</strong>
        </span>
        <span className="tabular text-muted">75 %</span>
      </span>
      <span className="block h-2 overflow-hidden rounded-full bg-felt-night ring-1 ring-line">
        <span className="block h-full w-3/4 rounded-full bg-brass" />
      </span>
      <span className="flex gap-2">
        {[0, 1, 2, 3].map((i) => (
          <Thumb key={i} card={cards[i]} className={`w-12 ${i > 1 ? "opacity-35 grayscale" : ""}`} />
        ))}
      </span>
    </span>
  );
}

/** Curva de maná y el comandante, como en la página de un mazo. */
function MiniDeck({ card }: { card?: Showcase[number] }) {
  const curve = [2, 6, 9, 7, 5, 3, 1];
  return (
    <span className="flex w-full items-end gap-4">
      <Thumb card={card} className="w-20" />
      <span className="flex h-24 flex-1 items-end gap-1">
        {curve.map((v, i) => (
          <span key={i} className="flex-1 rounded-t-sm bg-brass/80" style={{ height: `${(v / 9) * 100}%` }} />
        ))}
      </span>
    </span>
  );
}
