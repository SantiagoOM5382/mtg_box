import type { ReactNode, SVGProps } from "react";

/** Íconos de línea propios: 20 px, trazo 1.75, del color del texto. */
function Icon({ children, className = "size-5", ...rest }: SVGProps<SVGSVGElement> & { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...rest}
    >
      {children}
    </svg>
  );
}

type P = SVGProps<SVGSVGElement>;

/** Cartas en abanico */
export const IconCollection = (p: P) => (
  <Icon {...p}>
    <rect x="7" y="3" width="9" height="13" rx="1.5" />
    <path d="M4.5 5.5 3.6 6a1.5 1.5 0 0 0-.6 2l3.6 7.4" />
  </Icon>
);
/** Símbolo de expansión: escudo */
export const IconSets = (p: P) => (
  <Icon {...p}>
    <path d="M10 2.5 16 5v4.5c0 3.6-2.6 6.4-6 8-3.4-1.6-6-4.4-6-8V5l6-2.5Z" />
    <path d="M10 7v5M7.5 9.5h5" />
  </Icon>
);
export const IconPlus = (p: P) => (
  <Icon {...p}>
    <path d="M10 4v12M4 10h12" />
  </Icon>
);
/** Mazo: pila de cartas */
export const IconDeck = (p: P) => (
  <Icon {...p}>
    <rect x="5" y="4" width="10" height="13" rx="1.5" />
    <path d="M7 2.5h7.5A1.5 1.5 0 0 1 16 4v10" />
  </Icon>
);
export const IconUser = (p: P) => (
  <Icon {...p}>
    <circle cx="10" cy="7" r="3.25" />
    <path d="M3.5 17c.8-3 3.4-4.75 6.5-4.75S15.7 14 16.5 17" />
  </Icon>
);
export const IconSearch = (p: P) => (
  <Icon {...p}>
    <circle cx="8.75" cy="8.75" r="5.25" />
    <path d="m12.6 12.6 4 4" />
  </Icon>
);
export const IconFilter = (p: P) => (
  <Icon {...p}>
    <path d="M3.5 5.5h13M6 10h8M8.5 14.5h3" />
  </Icon>
);
export const IconClose = (p: P) => (
  <Icon {...p}>
    <path d="m5 5 10 10M15 5 5 15" />
  </Icon>
);
export const IconChevronLeft = (p: P) => (
  <Icon {...p}>
    <path d="m12 4.5-5.5 5.5 5.5 5.5" />
  </Icon>
);
export const IconChevronRight = (p: P) => (
  <Icon {...p}>
    <path d="m8 4.5 5.5 5.5L8 15.5" />
  </Icon>
);
/** Subir al inicio */
export const IconArrowUp = (p: P) => (
  <Icon {...p}>
    <path d="M10 16V4.5M5 9.5l5-5 5 5" />
  </Icon>
);
/** Voltear una carta de dos caras */
export const IconFlip = (p: P) => (
  <Icon {...p}>
    <path d="M3.5 8a6.5 6.5 0 0 1 11.6-3.2M16.5 12a6.5 6.5 0 0 1-11.6 3.2" />
    <path d="M15.5 2v3.2h-3.2M4.5 18v-3.2h3.2" />
  </Icon>
);
export const IconExternal = (p: P) => (
  <Icon {...p}>
    <path d="M11 3.5h5.5V9M16.5 3.5 9 11" />
    <path d="M14 12v3.5a1 1 0 0 1-1 1H4.5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1H8" />
  </Icon>
);
export const IconDownload = (p: P) => (
  <Icon {...p}>
    <path d="M10 3v9.5M6 9l4 4 4-4M3.5 16.5h13" />
  </Icon>
);
/** Cambio: flechas opuestas */
export const IconSwap = (p: P) => (
  <Icon {...p}>
    <path d="M4 7h11.5M12.5 4l3 3-3 3M16 13H4.5M7.5 10l-3 3 3 3" />
  </Icon>
);
export const IconMore = (p: P) => (
  <Icon {...p}>
    <circle cx="4.5" cy="10" r="0.9" fill="currentColor" />
    <circle cx="10" cy="10" r="0.9" fill="currentColor" />
    <circle cx="15.5" cy="10" r="0.9" fill="currentColor" />
  </Icon>
);
export const IconCheck = (p: P) => (
  <Icon {...p}>
    <path d="m4.5 10.5 3.5 3.5 7.5-8" />
  </Icon>
);
export const IconTrash = (p: P) => (
  <Icon {...p}>
    <path d="M4 5.5h12M8 5.5V4h4v1.5M5.5 5.5l.8 11h7.4l.8-11" />
  </Icon>
);
