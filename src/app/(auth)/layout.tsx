export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <p className="mb-8 font-display text-3xl font-bold text-brass">Gabinete</p>
        {children}
      </div>
    </main>
  );
}
