import type { ComponentProps, ReactNode } from "react";

const base =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md font-medium transition-[background-color,border-color,color,transform] duration-150 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60";

const variants = {
  primary: "bg-brass text-brass-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.25)] hover:bg-brass-strong",
  quiet: "border border-line text-ink hover:border-brass/50 hover:bg-raised",
  ghost: "text-muted hover:bg-raised hover:text-ink",
  danger: "border border-danger/50 text-danger hover:bg-danger/10",
} as const;

const sizes = { md: "px-4", sm: "px-3 text-sm" } as const;

export type ButtonVariant = keyof typeof variants;

/** Clases de botón, para enlaces que se ven como botón. */
export function buttonClass(variant: ButtonVariant = "primary", size: keyof typeof sizes = "md") {
  return `${base} ${variants[variant]} ${sizes[size]}`;
}

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  ...props
}: ComponentProps<"button"> & { variant?: ButtonVariant; size?: keyof typeof sizes }) {
  return <button className={`${buttonClass(variant, size)} ${className}`} {...props} />;
}

/** Botón cuadrado de 44 px con solo un ícono: el nombre va en `label`. */
export function IconButton({
  label,
  className = "",
  children,
  ...props
}: ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex size-11 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-raised hover:text-ink disabled:opacity-50 ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

const tones = {
  brass: "bg-brass/15 text-brass-strong ring-brass/40",
  muted: "bg-raised/70 text-muted ring-line",
  ok: "bg-ok/10 text-ok ring-ok/30",
  danger: "bg-danger/10 text-danger ring-danger/30",
} as const;

export function Badge({
  tone = "muted",
  children,
  className = "",
  title,
}: {
  tone?: keyof typeof tones;
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export const inputClass =
  "min-h-11 w-full rounded-md border border-line bg-felt-deep px-3 text-ink placeholder:text-muted/70 transition-colors hover:border-muted/40 focus:border-brass focus:outline-none focus-visible:outline-2";

export function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-muted">{label}</span>
      {children}
      {hint && !error && <span className="text-sm text-muted">{hint}</span>}
      {error && (
        <span role="alert" className="text-sm text-danger">
          {error}
        </span>
      )}
    </label>
  );
}
