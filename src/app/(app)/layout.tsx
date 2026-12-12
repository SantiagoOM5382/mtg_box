import { mainClass, SiteHeader } from "@/components/nav/SiteHeader";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className={mainClass}>{children}</main>
    </>
  );
}
