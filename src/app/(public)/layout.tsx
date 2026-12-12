import { mainClass, SiteHeader } from "@/components/nav/SiteHeader";

/** Páginas que se ven sin sesión: perfiles públicos, directorio de jugadores e inicio. */
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className={mainClass}>{children}</main>
    </>
  );
}
