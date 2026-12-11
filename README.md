# Gabinete: mi colección de Magic

App para llevar el inventario de mis cartas de Magic: The Gathering (cuántas copias, de qué edición, foil o no y en qué estado) y filtrarlas por color, expansión, rareza y tipo. Cada usuario ve solo su colección. Los datos de las cartas vienen de [Scryfall](https://scryfall.com/docs/api).

Stack: Next.js 16, Auth.js v5 (email y contraseña), Postgres con Drizzle y Tailwind 4.

## Correr en local

Necesitas Node 24 y Docker.

```bash
npm install
cp .env.example .env.local        # luego pon un AUTH_SECRET: npx auth secret
npm run db:up                     # Postgres en Docker (puerto 5433, crea también mtg_test)
npm run db:push                   # crea las tablas en la base mtg
npm run dev                       # http://localhost:3000
```

Para las pruebas agrega `TEST_DATABASE_URL=postgres://mtg:mtg@localhost:5433/mtg_test` a `.env.local`.

```bash
npm run db:push:test              # tablas en la base de pruebas (una vez, y cada vez que cambie el esquema)
npm test                          # Vitest: Scryfall, colección, filtros y usuarios
```

Flujo completo con Playwright (requiere la app corriendo; usa `playwright-core` y el Chromium ya instalados en la máquina):

```bash
npm run build && npx next start -p 3100
BASE_URL=http://localhost:3100 node tests/e2e/flow.mjs
```

## Perfil público

Cada usuario decide en **Mi perfil** si su gabinete es público (`/u/<apodo>`) y qué muestra: formatos,
mazo destacado, frase, enlace de contacto (Instagram, Facebook o `https://wa.me/...`) y si se ven precios.
En Mi colección se marcan cartas con "La cambio / la vendo"; en el perfil solo salen para cambio las copias
que no están en un mazo. `/jugadores` lista los gabinetes públicos. Nunca se publican el email ni el estado
de las copias.

Si `npm run db:push` pide truncar `users` al agregar la restricción única del apodo, **no aceptes**: esa
columna es nueva y está vacía; aplica los `alter table ... add column` a mano y vuelve a correr el push.

## Desplegar en Vercel

1. Sube el proyecto a un repo de GitHub e impórtalo en Vercel.
2. En el proyecto de Vercel: **Storage → Create → Neon (Postgres)**. Eso crea `DATABASE_URL` en las variables de entorno.
3. Agrega la variable `AUTH_SECRET` (genera una con `npx auth secret`).
4. Crea las tablas en Neon una vez desde tu máquina, con la URL **directa** (sin `-pooler`):
   ```bash
   DATABASE_URL_UNPOOLED="<URL directa de Neon>" npx drizzle-kit push
   ```
   En Vercel, `DATABASE_URL` debe ser la URL **con `-pooler`**. A ambas quítales `&channel_binding=require`.
5. Despliega. Cada vez que cambie `src/db/schema.ts`, repite el paso 4.

## Estructura

- `src/db/schema.ts`: tablas `users`, `cards` (copia local de cada edición de Scryfall que alguien agregó) y `collection_entries` (usuario + edición + acabado + estado + idioma → cantidad).
- `src/lib/scryfall.ts`: cliente de Scryfall (autocompletar, ediciones de una carta, carta por id).
- `src/lib/collection.ts`: agregar (suma si ya existe), cambiar cantidad, quitar, listar con filtros y resumen.
- `src/auth.ts`, `src/auth.config.ts`, `src/proxy.ts`: login y protección de rutas.
- `src/app/(app)/collection` y `src/app/(app)/add`: las dos pantallas.
- `docs/plans/`: diseño y plan.
# mtg_box
