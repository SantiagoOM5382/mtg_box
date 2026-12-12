import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Las pruebas E2E construyen en otra carpeta para no borrar la del servidor de desarrollo.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Toda la app es por usuario (sesión + BD): no hay contenido estático que ganar con Cache Components.
  cacheComponents: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    // Scryfall ya sirve las imágenes optimizadas desde su CDN y rechaza el optimizador de Next (400).
    // Servirlas directo además evita gastar la cuota de optimización de imágenes de Vercel.
    unoptimized: true,
    remotePatterns: [{ protocol: "https", hostname: "cards.scryfall.io" }],
  },
};

export default nextConfig;
