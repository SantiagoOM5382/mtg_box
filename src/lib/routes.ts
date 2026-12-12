/** Páginas que se ven sin iniciar sesión (además de /login y /register, que tienen su propia regla). */
export function isPublicPath(pathname: string): boolean {
  if (pathname === "/") return true;
  if (pathname === "/jugadores" || pathname.startsWith("/jugadores/")) return true;
  // Detalle de una carta para la ficha: solo datos públicos de Scryfall.
  if (/^\/api\/cards\/[^/]+$/.test(pathname)) return true;
  return /^\/u\/[^/]+(\/.*)?$/.test(pathname);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Para no mandarle a Postgres un id que haría fallar el cast a uuid (500 en vez de 404). */
export function isUuid(s: string): boolean {
  return UUID.test(s);
}
