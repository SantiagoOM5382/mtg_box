"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
  ViewTransition,
} from "react";
import { setForTradeAction } from "@/app/(app)/collection/actions";
import { ContactButton } from "@/components/ContactButton";
import { IconChevronLeft, IconChevronRight, IconClose, IconExternal, IconFlip, IconSwap } from "@/components/icons";
import { ManaCost, RulesText } from "@/components/ManaText";
import { SetIcon } from "@/components/SetIcon";
import { Badge, IconButton } from "@/components/ui";
import { CARD_LANGS, isCardLang, priceFor, type CardDetail, type CardFace } from "@/lib/card-detail";
import { FINISH_LABEL, formatUsd, LANGUAGE_LABEL, RARITY_LABEL } from "@/lib/format";
import { neighbors, stageImages, type ViewerItem } from "@/lib/viewer";
import { cssSafe } from "./ViewerTrigger";

const FORMATS: [string, string][] = [
  ["commander", "Commander"],
  ["standard", "Standard"],
  ["pioneer", "Pioneer"],
  ["modern", "Modern"],
  ["legacy", "Legacy"],
  ["vintage", "Vintage"],
  ["pauper", "Pauper"],
];

const LEGALITY: Record<string, { label: string; tone: "ok" | "muted" | "danger" | "brass" }> = {
  legal: { label: "Legal", tone: "ok" },
  not_legal: { label: "No legal", tone: "muted" },
  banned: { label: "Prohibida", tone: "danger" },
  restricted: { label: "Restringida", tone: "brass" },
};

type Load = { status: "loading" } | { status: "ok"; detail: CardDetail } | { status: "error" };

/** Detalles ya pedidos en esta visita: pasar de una carta a otra y volver no repite la llamada. */
const cache = new Map<string, CardDetail>();

function useDetail(scryfallId: string, lang: string) {
  const key = `${scryfallId}|${lang}`;
  const [results, setResults] = useState<Record<string, CardDetail | "error">>({});
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (cache.has(key)) return;
    const ctrl = new AbortController();
    fetch(`/api/cards/${scryfallId}?lang=${encodeURIComponent(lang)}`, { signal: ctrl.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error(String(r.status));
        const detail = (await r.json()) as CardDetail;
        cache.set(key, detail);
        setResults((prev) => ({ ...prev, [key]: detail }));
      })
      .catch((e: Error) => {
        if (e.name !== "AbortError") setResults((prev) => ({ ...prev, [key]: "error" }));
      });
    return () => ctrl.abort();
  }, [key, scryfallId, lang, attempt]);

  const hit = cache.get(key);
  const state: Load = hit
    ? { status: "ok", detail: hit }
    : results[key] === "error"
      ? { status: "error" }
      : { status: "loading" };
  return {
    state,
    retry: () => {
      setResults((prev) => {
        const rest = { ...prev };
        delete rest[key];
        return rest;
      });
      setAttempt((a) => a + 1);
    },
  };
}

/** Idioma en que se quiere leer el texto de las cartas; se recuerda en este navegador. */
const LANG_KEY = "gabinete:idioma-texto";
const langListeners = new Set<() => void>();

function subscribeLang(cb: () => void) {
  langListeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    langListeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

function readLang(): string | null {
  try {
    const v = localStorage.getItem(LANG_KEY);
    return v && isCardLang(v) ? v : null;
  } catch {
    return null; // almacenamiento bloqueado: se usa el idioma de la copia
  }
}

function saveLang(lang: string) {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    /* sin almacenamiento: la elección dura mientras la ficha siga abierta */
  }
  langListeners.forEach((l) => l());
}

type Props = {
  item: ViewerItem;
  items: ViewerItem[];
  keys: string[];
  onNavigate: (key: string) => void;
  onClose: () => void;
};

export function CardViewer({ item, items, keys, onNavigate, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { state, retry } = useDetail(item.scryfallId, item.lang);
  const detail = state.status === "ok" ? state.detail : null;
  const [chosenLang, setChosenLang] = useState<string | null>(null);
  const savedLang = useSyncExternalStore(subscribeLang, readLang, () => null);
  const textLang = chosenLang ?? savedLang ?? item.lang;
  const text = useDetail(item.scryfallId, textLang);
  const textDetail = text.state.status === "ok" ? text.state.detail : null;
  const [face, setFace] = useState(0);
  const { prev, next } = neighbors(keys, item.key);
  const position = keys.indexOf(item.key) + 1;

  // Al cambiar de carta se vuelve a la cara frontal.
  const [shownKey, setShownKey] = useState(item.key);
  if (shownKey !== item.key) {
    setShownKey(item.key);
    setFace(0);
  }

  const closing = useRef(false);
  const closeOnce = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    onClose();
  }, [onClose]);

  useEffect(() => {
    const d = dialog.current;
    closing.current = false; // en desarrollo (StrictMode) el efecto se monta dos veces
    if (d && !d.open) d.showModal();
    return () => {
      // Cerrar al desmontar no es "el usuario cerró": no debe tocar la URL.
      closing.current = true;
      d?.close();
    };
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowLeft" && prev) onNavigate(prev);
      if (e.key === "ArrowRight" && next) onNavigate(next);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [prev, next, onNavigate]);

  // Precarga las vecinas para que pasar de carta sea inmediato.
  useEffect(() => {
    for (const k of [prev, next]) {
      const img = items.find((i) => i.key === k)?.imageNormal;
      if (img) new Image().src = img;
    }
  }, [prev, next, items]);

  const faces = detail?.faces ?? [];
  const front = faces[face] ?? faces[0];
  const displayName = item.printedName ?? front?.printedName ?? item.name;
  const artCrop = front?.artCrop ?? faces[0]?.artCrop ?? null;

  return (
    <dialog
      ref={dialog}
      aria-labelledby="ficha-nombre"
      onCancel={(e) => {
        e.preventDefault();
        closeOnce();
      }}
      // El navegador puede cerrar el <dialog> sin un "cancel" cancelable (p. ej. el gesto Atrás de Android):
      // igual hay que quitar ?carta= para que la ficha no quede montada e invisible.
      // El evento "close" llega en una tarea aparte: en desarrollo (StrictMode) el efecto cierra y vuelve a
      // abrir el <dialog> y ese "close" atrasado llega con la ficha ya abierta otra vez. Solo cuenta si sigue cerrado.
      onClose={() => {
        if (!dialog.current?.open) closeOnce();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeOnce();
      }}
      className="fixed inset-0 m-0 size-full max-h-none max-w-none overflow-hidden bg-transparent p-0 text-ink backdrop:bg-felt-night/80 backdrop:backdrop-blur-sm"
    >
      {/* Fondo: el arte de la carta ampliado bajo un velo */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {artCrop && (
          // eslint-disable-next-line @next/next/no-img-element -- fondo decorativo desenfocado
          <img
            key={artCrop}
            src={artCrop}
            alt=""
            className="size-full scale-125 object-cover opacity-0 blur-3xl transition-opacity duration-700 [&.loaded]:opacity-90"
            onLoad={(e) => e.currentTarget.classList.add("loaded")}
          />
        )}
        <div className="absolute inset-0 bg-veil" />
      </div>

      <div
        className="relative flex size-full flex-col overflow-y-auto overscroll-contain md:flex-row md:items-center md:justify-center md:gap-10 md:overflow-hidden md:px-10"
        onClick={(e) => {
          if (e.target === e.currentTarget) closeOnce();
        }}
      >
        {/* Barra superior: posición y cerrar */}
        <div className="sticky top-0 z-20 flex items-center justify-between bg-gradient-to-b from-felt-night/80 to-transparent px-2 pb-6 pt-2 md:absolute md:inset-x-0 md:bg-none md:px-4">
          <span className="tabular px-3 text-sm text-muted" aria-live="polite">
            {position} de {keys.length}
          </span>
          <IconButton label="Cerrar" onClick={closeOnce} className="text-ink hover:bg-ink/10">
            <IconClose className="size-6" />
          </IconButton>
        </div>

        <CardStage
          item={item}
          detail={detail}
          face={face}
          onSwipe={(dir) => {
            const k = dir === "left" ? next : prev;
            if (k) onNavigate(k);
          }}
        />

        <section
          className="relative z-10 flex w-full flex-col gap-5 px-5 pb-28 pt-6 md:max-h-[88vh] md:w-[26rem] md:shrink-0 md:overflow-y-auto md:rounded-2xl md:border md:border-line/60 md:bg-felt-deep/80 md:p-7 md:shadow-float md:backdrop-blur-md"
          style={{ animation: "rise 420ms var(--ease-out-expo) both" }}
        >
          <header className="flex flex-col gap-1.5">
            <div className="flex items-start justify-between gap-3">
              <h2 id="ficha-nombre" className="min-w-0 font-display text-3xl font-bold leading-[1.05]">
                {displayName}
              </h2>
              {front && faces.length === 1 && (
                <span className="pt-1.5">
                  <ManaCost cost={front.manaCost} />
                </span>
              )}
            </div>
            {displayName !== item.name && <p className="text-muted">{item.name}</p>}
            <div className="mt-1 flex flex-wrap gap-1.5">
              {item.finish !== "nonfoil" && <Badge tone="brass">{FINISH_LABEL[item.finish] ?? item.finish}</Badge>}
              {item.lang !== "en" && <Badge>{LANGUAGE_LABEL[item.lang] ?? item.lang.toUpperCase()}</Badge>}
              {item.quantity != null && (
                <Badge>
                  {item.quantity} {item.quantity === 1 ? "copia" : "copias"}
                </Badge>
              )}
            </div>
          </header>

          {state.status === "loading" && <DetailSkeleton />}
          {state.status === "error" && (
            <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-danger/40 p-4">
              <p>No se pudo cargar el texto de la carta.</p>
              <button
                type="button"
                onClick={retry}
                className="min-h-11 rounded-md border border-line px-4 font-medium hover:bg-raised"
              >
                Reintentar
              </button>
            </div>
          )}

          {detail && (
            <>
              {detail.flippable && (
                <button
                  type="button"
                  onClick={() => setFace((f) => (f + 1) % faces.length)}
                  className="flex min-h-11 items-center gap-2 self-start rounded-full border border-line px-4 text-sm font-medium transition-colors hover:border-brass/60 hover:bg-raised"
                >
                  <IconFlip className="size-4 text-brass" />
                  Voltear · ver {face === 0 ? "reverso" : "frente"}
                </button>
              )}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <label htmlFor="ficha-idioma" className="text-sm text-muted">
                  Texto en
                </label>
                <select
                  id="ficha-idioma"
                  value={textLang}
                  onChange={(e) => {
                    setChosenLang(e.target.value);
                    saveLang(e.target.value);
                  }}
                  className="min-h-11 rounded-md border border-line bg-felt-deep px-3 text-ink transition-colors hover:border-brass/60 focus-visible:border-brass"
                >
                  {CARD_LANGS.map((l) => (
                    <option key={l} value={l}>
                      {LANGUAGE_LABEL[l] ?? l}
                    </option>
                  ))}
                </select>
              </div>
              {text.state.status === "loading" && <TextSkeleton />}
              {text.state.status === "error" && (
                <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-danger/40 p-4">
                  <p>No se pudo cargar el texto en {LANGUAGE_LABEL[textLang] ?? textLang}.</p>
                  <button
                    type="button"
                    onClick={text.retry}
                    className="min-h-11 rounded-md border border-line px-4 font-medium hover:bg-raised"
                  >
                    Reintentar
                  </button>
                </div>
              )}
              {textDetail && (
                <>
                  {textLang !== "en" && textDetail.lang !== textLang && (
                    <p className="text-sm text-muted">
                      Scryfall no tiene esta carta en {(LANGUAGE_LABEL[textLang] ?? textLang).toLowerCase()}; se muestra en
                      inglés.
                    </p>
                  )}
                  {textLang !== "en" && textDetail.textSource && (
                    <p className="text-sm text-muted">Texto de la edición {textDetail.textSource.setName}.</p>
                  )}
                  {(detail.flippable ? [textDetail.faces[face] ?? textDetail.faces[0]] : textDetail.faces).map((f, i) => (
                    <FaceText
                      key={`${item.key}-${textLang}-${f.name}-${i}`}
                      face={f}
                      printed={textLang !== "en" && textDetail.lang === textLang}
                      showCost={textDetail.faces.length > 1}
                      title={displayName}
                    />
                  ))}
                </>
              )}

              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 border-t border-line/60 pt-4 text-sm">
                <dt className="text-muted">Expansión</dt>
                <dd className="flex items-center gap-2">
                  <SetIcon code={detail.setCode} className="size-4 text-brass" />
                  <span>
                    {detail.setName}{" "}
                    <span className="tabular whitespace-nowrap text-muted">
                      {detail.setCode.toUpperCase()} #{detail.collectorNumber}
                    </span>
                  </span>
                </dd>
                <dt className="text-muted">Rareza</dt>
                <dd>{RARITY_LABEL[detail.rarity] ?? detail.rarity}</dd>
                {detail.artist && (
                  <>
                    <dt className="text-muted">Ilustración</dt>
                    <dd>{detail.artist}</dd>
                  </>
                )}
                {item.showPrices && (
                  <>
                    <dt className="text-muted">Precio</dt>
                    <dd className="tabular">
                      {formatUsd(priceFor(detail.prices, item.finish))}
                      {item.lang !== "en" && <span className="text-muted"> (ref. inglés)</span>}
                    </dd>
                  </>
                )}
              </dl>

              <section aria-labelledby="ficha-legalidad" className="flex flex-col gap-2">
                <h3 id="ficha-legalidad" className="text-sm font-medium text-muted">
                  Legalidad
                </h3>
                <ul className="flex flex-wrap gap-1.5">
                  {FORMATS.map(([k, label]) => {
                    const l = LEGALITY[detail.legalities[k] ?? "not_legal"] ?? LEGALITY.not_legal;
                    return (
                      <li key={k}>
                        <Badge tone={l.tone} className="text-sm">
                          {label}
                          <span className="opacity-80">· {l.label}</span>
                        </Badge>
                      </li>
                    );
                  })}
                </ul>
              </section>
            </>
          )}

          {item.owner && <OwnerBlock key={item.key} item={item} />}
          {item.public && <PublicBlock item={item} />}

          {detail?.scryfallUri && (
            <a
              href={detail.scryfallUri}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-11 items-center gap-2 self-start text-sm text-muted transition-colors hover:text-ink"
            >
              <IconExternal className="size-4" />
              Ver en Scryfall
            </a>
          )}
        </section>

        {/* Anterior / siguiente: a los lados en escritorio, abajo en el celular */}
        <nav
          aria-label="Cambiar de carta"
          className="fixed inset-x-0 bottom-0 z-20 flex justify-between gap-2 bg-gradient-to-t from-felt-night/90 to-transparent px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-6 md:pointer-events-none md:inset-y-0 md:items-center md:bg-none md:px-3 md:py-0"
        >
          <IconButton
            label="Carta anterior"
            disabled={!prev}
            onClick={() => prev && onNavigate(prev)}
            className="pointer-events-auto size-12 rounded-full border border-line/70 bg-felt-deep/80 text-ink backdrop-blur hover:bg-raised disabled:invisible"
          >
            <IconChevronLeft className="size-6" />
          </IconButton>
          <IconButton
            label="Carta siguiente"
            disabled={!next}
            onClick={() => next && onNavigate(next)}
            className="pointer-events-auto size-12 rounded-full border border-line/70 bg-felt-deep/80 text-ink backdrop-blur hover:bg-raised disabled:invisible"
          >
            <IconChevronRight className="size-6" />
          </IconButton>
        </nav>
      </div>
    </dialog>
  );
}

/** La carta grande: inclinación 3D que sigue al puntero, brillo foil, volteo y deslizar en el celular. */
function CardStage({
  item,
  detail,
  face,
  onSwipe,
}: {
  item: ViewerItem;
  detail: CardDetail | null;
  face: number;
  onSwipe: (dir: "left" | "right") => void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const foil = item.finish !== "nonfoil";

  const tilt = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    const el = stage.current;
    if (!el || e.pointerType !== "mouse") return;
    if (!window.matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty("--ry", `${(x * 12).toFixed(2)}deg`);
    el.style.setProperty("--rx", `${(-y * 12).toFixed(2)}deg`);
    el.style.setProperty("--gx", `${((x + 0.5) * 100).toFixed(1)}%`);
  }, []);

  const reset = useCallback(() => {
    stage.current?.style.setProperty("--ry", "0deg");
    stage.current?.style.setProperty("--rx", "0deg");
  }, []);

  // La imagen de la copia (p. ej. en español) manda si Scryfall no tiene esa edición localizada.
  const useDetailImages = detail && (detail.lang === item.lang || item.lang === "en");
  const faces = detail?.faces ?? [];
  const imgs = stageImages(detail, item);

  return (
    <div
      className="relative z-10 flex shrink-0 items-center justify-center px-10 pt-2 [perspective:1400px] md:px-0 md:pt-0"
      onPointerMove={tilt}
      onPointerLeave={reset}
      onPointerDown={(e) => {
        if (e.pointerType !== "mouse") start.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={(e) => {
        const s = start.current;
        start.current = null;
        if (!s) return;
        const dx = e.clientX - s.x;
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(e.clientY - s.y)) onSwipe(dx < 0 ? "left" : "right");
      }}
    >
      <div
        ref={stage}
        className="w-[min(78vw,24rem)] transition-transform duration-300 ease-out-expo md:w-[min(28rem,calc(80vh*0.716))]"
        style={{ transform: "rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg))", transformStyle: "preserve-3d" }}
      >
        <ViewTransition name={`carta-${cssSafe(item.key)}`}>
          <div
            className="relative aspect-[63/88] w-full transition-transform duration-700 ease-out-expo"
            style={{ transformStyle: "preserve-3d", transform: `rotateY(${face % 2 ? 180 : 0}deg)` }}
          >
            {imgs ? (
              imgs.slice(0, 2).map((f, i) => (
                <BigImage
                  key={i}
                  normal={f.imageNormal}
                  large={f.imageLarge}
                  alt={f.name}
                  foil={foil}
                  className={i === 1 ? "[transform:rotateY(180deg)]" : ""}
                />
              ))
            ) : (
              <BigImage
                normal={item.imageNormal}
                large={useDetailImages ? (faces[0]?.imageLarge ?? null) : null}
                alt={item.name}
                foil={foil}
              />
            )}
          </div>
        </ViewTransition>
      </div>
    </div>
  );
}

function BigImage({
  normal,
  large,
  alt,
  foil,
  className = "",
}: {
  normal: string | null;
  large: string | null;
  alt: string;
  foil: boolean;
  className?: string;
}) {
  const [loaded, setLoaded] = useState<string | null>(null);
  return (
    <span
      className={`absolute inset-0 overflow-hidden rounded-[4.75%/3.4%] bg-surface shadow-[0_30px_80px_-20px_rgb(0_0_0/0.9),0_4px_12px_rgb(0_0_0/0.5)] [backface-visibility:hidden] ${className}`}
    >
      {normal && (
        // eslint-disable-next-line @next/next/no-img-element -- ya viene del CDN de Scryfall
        <img src={normal} alt={alt} className="absolute inset-0 size-full object-cover" draggable={false} />
      )}
      {large && (
        // eslint-disable-next-line @next/next/no-img-element -- versión grande encima, aparece al cargar
        <img
          src={large}
          alt=""
          aria-hidden="true"
          draggable={false}
          onLoad={() => setLoaded(large)}
          className={`absolute inset-0 size-full object-cover transition-opacity duration-300 ${
            loaded === large ? "opacity-100" : "opacity-0"
          }`}
        />
      )}
      {foil && (
        <span
          aria-hidden="true"
          className="foil-sheen"
          data-active="true"
          style={{ backgroundPosition: "var(--gx, 50%) 50%" }}
        />
      )}
    </span>
  );
}

function FaceText({
  face,
  printed,
  showCost,
  title,
}: {
  face: CardFace;
  /** Mostrar el texto impreso (idioma elegido) en vez del oracle en inglés. */
  printed: boolean;
  showCost: boolean;
  /** Título de la ficha: si el nombre de esta cara es otro (p. ej. traducido), se muestra encima del texto. */
  title: string;
}) {
  const usePrinted = printed && !!face.printedText;
  const text = usePrinted ? face.printedText : face.oracleText;
  const type = usePrinted ? (face.printedTypeLine ?? face.typeLine) : face.typeLine;
  const name = (printed && face.printedName) || face.name;
  // El texto de ambientación viene en el idioma del detalle: solo cuadra con el impreso o con el inglés.
  const flavor = usePrinted || !printed ? face.flavorText : null;
  const stats =
    face.power != null && face.toughness != null
      ? `${face.power}/${face.toughness}`
      : face.loyalty != null
        ? `Lealtad ${face.loyalty}`
        : face.defense != null
          ? `Defensa ${face.defense}`
          : null;

  return (
    <article className="flex flex-col gap-3">
      {(showCost || name !== title) && (
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="font-display text-xl font-medium">{name}</h3>
          {showCost && <ManaCost cost={face.manaCost} size="sm" />}
        </div>
      )}
      {type && <p className="font-medium text-ink/90">{type}</p>}
      {text && (
        <div className="rounded-lg bg-felt-night/40 p-4 text-[0.95rem] ring-1 ring-line/50">
          <RulesText text={text} />
          {flavor && <p className="mt-3 border-t border-line/50 pt-3 font-display italic text-muted">{flavor}</p>}
        </div>
      )}
      {stats && <span className="tabular self-start rounded-md bg-raised px-2.5 py-1 font-display font-bold">{stats}</span>}
    </article>
  );
}

function OwnerBlock({ item }: { item: ViewerItem }) {
  const owner = item.owner!;
  const router = useRouter();
  const [pending, start] = useTransition();
  const [trade, setTrade] = useState(owner.forTrade);
  const [error, setError] = useState<string | null>(null);

  function toggle() {
    const value = !trade;
    setTrade(value);
    setError(null);
    start(async () => {
      try {
        await Promise.all(owner.entryIds.map((id) => setForTradeAction(id, value)));
        router.refresh();
      } catch {
        setTrade(!value);
        setError("No se pudo guardar. Intenta de nuevo.");
      }
    });
  }

  return (
    <section aria-labelledby="ficha-copias" className="flex flex-col gap-3 border-t border-line/60 pt-4">
      <h3 id="ficha-copias" className="font-display text-lg font-medium">
        Tus copias
      </h3>
      <ul className="flex flex-col gap-1 text-sm">
        {owner.copies.map((c, i) => (
          <li key={i} className="flex justify-between gap-3">
            <span>{c.label}</span>
            <span className="tabular text-muted">×{c.quantity}</span>
          </li>
        ))}
      </ul>
      {owner.decks.length > 0 && (
        <p className="text-sm text-muted">
          En{" "}
          {owner.decks.map((d, i) => (
            <span key={d.id}>
              {i > 0 && ", "}
              <Link href={`/decks/${d.id}`} className="text-ink underline-offset-4 hover:text-brass hover:underline">
                {d.name}
              </Link>{" "}
              ({d.quantity})
            </span>
          ))}
        </p>
      )}
      <button
        type="button"
        aria-pressed={trade}
        onClick={toggle}
        disabled={pending}
        className={`flex min-h-11 items-center gap-3 self-start rounded-full border px-4 text-sm font-medium transition-colors ${
          trade ? "border-brass bg-brass/15 text-brass-strong" : "border-line text-muted hover:text-ink"
        }`}
      >
        <IconSwap className="size-4" />
        La cambio / la vendo
      </button>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}

function PublicBlock({ item }: { item: ViewerItem }) {
  const pub = item.public!;
  if (pub.forTradeQuantity <= 0) return null;
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-brass/40 bg-brass/5 p-4">
      <p className="flex items-center gap-2 font-medium text-brass-strong">
        <IconSwap className="size-4" />
        La cambia o la vende
        {item.quantity && item.quantity > 1 ? ` (${pub.forTradeQuantity} de ${item.quantity})` : ""}
      </p>
      {pub.contactUrl && (
        <ContactButton
          contactUrl={pub.contactUrl}
          message={pub.askText}
          label="Preguntar por esta carta"
          className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-brass px-4 font-medium text-brass-ink hover:bg-brass-strong"
        />
      )}
    </section>
  );
}

function DetailSkeleton() {
  return (
    <div aria-hidden="true" className="flex animate-pulse flex-col gap-3">
      <div className="h-5 w-2/3 rounded bg-raised" />
      <div className="h-28 rounded-lg bg-raised/70" />
      <div className="h-4 w-1/2 rounded bg-raised" />
      <div className="flex gap-1.5">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="h-6 w-20 rounded-full bg-raised" />
        ))}
      </div>
    </div>
  );
}

function TextSkeleton() {
  return (
    <div aria-hidden="true" className="flex animate-pulse flex-col gap-3">
      <div className="h-5 w-1/2 rounded bg-raised" />
      <div className="h-28 rounded-lg bg-raised/70" />
    </div>
  );
}
