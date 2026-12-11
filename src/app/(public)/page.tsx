import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";

export default async function Home() {
  if ((await auth())?.user) redirect("/collection");
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6 py-16">
      <h1 className="font-display text-4xl font-medium leading-tight">
        Tu colección de Magic, en orden y a la vista.
      </h1>
      <p className="text-lg text-muted">
        Lleva la cuenta de cada carta (edición, foil, idioma), arma tus mazos con las copias que tienes y, si
        quieres, publica tu gabinete para que otros vean qué juegas y qué cambias.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link
          href="/register"
          className="inline-flex min-h-11 items-center rounded-md bg-brass px-5 font-medium text-brass-ink hover:bg-brass-strong"
        >
          Crear cuenta
        </Link>
        <Link href="/login" className="inline-flex min-h-11 items-center rounded-md border border-line px-5 hover:bg-raised">
          Entrar
        </Link>
        <Link href="/jugadores" className="inline-flex min-h-11 items-center px-2 text-brass underline-offset-4 hover:underline">
          Ver gabinetes públicos
        </Link>
      </div>
    </div>
  );
}
