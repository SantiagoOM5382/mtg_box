import { getToken } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";
import { isPublicPath } from "@/lib/routes";

const PUBLIC_PATHS = ["/login", "/register"];

/**
 * Solo LEE la sesión (no la reescribe). El proxy de Auth.js renueva la cookie en cada respuesta,
 * y una petición que seguía en curso al cerrar sesión volvía a dejar la sesión abierta.
 */
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = await getToken({
    req,
    secret: process.env.AUTH_SECRET,
    secureCookie: req.nextUrl.protocol === "https:",
  });
  // Perfiles públicos, directorio e inicio: se ven con o sin sesión.
  if (isPublicPath(pathname)) return NextResponse.next();

  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (isPublic) {
    // Con sesión no tiene sentido ver login/registro. Solo en GET: un POST es una Server Action.
    if (token && req.method === "GET") return NextResponse.redirect(new URL("/collection", req.url));
    return NextResponse.next();
  }
  if (!token) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Tu sesión terminó. Vuelve a iniciar sesión." }, { status: 401 });
    }
    const login = new URL("/login", req.url);
    return NextResponse.redirect(login);
  }
  return NextResponse.next();
}

export const config = {
  // Todo salvo la API de auth, archivos de Next e imágenes/íconos estáticos.
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|svg|ico|webp)$).*)"],
};
