# Colección de Magic (MVP) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** App Next.js donde cada usuario registra y filtra su colección de cartas de Magic, con datos de Scryfall, desplegable en Vercel.

**Architecture:** Next.js App Router con Server Components y Server Actions; Auth.js v5 (Credentials + JWT) protege las rutas; Drizzle sobre Postgres guarda usuarios, una caché de impresiones de Scryfall (`cards`) y las entradas de colección. La lógica pura (mapeo de Scryfall, construcción de filtros) vive en `src/lib` y se prueba con Vitest; el acceso a BD se prueba contra el Postgres de Docker.

**Tech Stack:** Next.js 16, React 19, TypeScript, Tailwind 4, next-auth@beta (v5), drizzle-orm 0.45 + drizzle-kit 0.31, postgres (postgres.js), bcryptjs 3, zod 4, vitest, playwright-core (ruta en CLAUDE.md global).

**Spec:** [2026-12-11-coleccion-mtg-design.md](2026-12-11-coleccion-mtg-design.md)

## Global Constraints

- Nunca `git commit` (regla del usuario). No hay repo git aún; no crearlo salvo que el usuario lo pida.
- UI en español.
- Toda request a Scryfall lleva `User-Agent: MTGCollection/0.1` y `Accept: application/json`.
- Toda consulta o mutación de `collection_entries` filtra por el `user_id` de la sesión.
- Email se normaliza con `trim().toLowerCase()` al registrar y al iniciar sesión.
- Postgres local: Docker `postgres:17`, puerto host `5433`, BD `mtg`, usuario/clave `mtg`/`mtg`. Base de pruebas: `mtg_test` en el mismo contenedor.
- Variables: `DATABASE_URL`, `AUTH_SECRET` (en `.env.local`; `.env.example` versionable).
- Frontend: usar las skills `ui-ux-pro-max` y `frontend-design`; QA final con Playwright.

## Review Focus

1. Doble clic en "Agregar" o agregar la misma combinación dos veces → una sola fila con cantidad sumada (upsert `ON CONFLICT`). Test en Task 3.
2. Usuario B intenta cambiar/borrar la entrada de A pasando su id → no cambia nada. Test en Task 3.
3. Restar hasta 0 → la entrada se borra, no queda con cantidad 0 ni negativa. Test en Task 3.
4. Cartas de dos caras (transform/MDFC) sin `image_uris` arriba y sin precio → se usa `card_faces[0].image_uris`, precio `null` se muestra como "—". Test en Task 2.
5. Scryfall responde 404 (sin resultados) o 429/5xx → la búsqueda devuelve lista vacía o un error legible, la página no se cae. Test en Task 2.

---

### Task 1: Proyecto base, Postgres y esquema

**Files:**
- Create: proyecto con `npx create-next-app@latest . --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm` (borrar antes el `index.js` vacío)
- Create: `docker-compose.yml`, `.env.example`, `.env.local`, `drizzle.config.ts`, `src/db/schema.ts`, `src/db/index.ts`, `vitest.config.ts`, `tests/setup-db.ts`
- Test: `tests/db/schema.test.ts`

**Interfaces:**
- Produces: `db` (instancia Drizzle) en `@/db`; tablas `users`, `cards`, `collectionEntries` y tipos `Finish = 'nonfoil'|'foil'|'etched'`, `Condition = 'NM'|'LP'|'MP'|'HP'|'DMG'` en `@/db/schema`. Scripts npm: `db:up`, `db:push`, `test`.

- [ ] **Step 1:** Crear el proyecto Next, instalar dependencias (`next-auth@beta drizzle-orm postgres bcryptjs zod` y dev `drizzle-kit vitest dotenv`), `docker-compose.yml` con el servicio Postgres de Global Constraints y un init script que cree `mtg_test`.
- [ ] **Step 2:** Escribir `src/db/schema.ts` con las tres tablas del spec (sección Datos), el índice único `(user_id, card_id, finish, condition, language)` y `check (quantity > 0)`.
- [ ] **Step 3:** Escribir `tests/db/schema.test.ts`: insertar un usuario, una carta y una entrada; insertar la misma combinación otra vez falla por unicidad; insertar `quantity = 0` falla.
- [ ] **Step 4:** `npm run db:up && npm run db:push` (contra `mtg` y `mtg_test`) y `npm test` → PASS.

### Task 2: Cliente de Scryfall y mapeo

**Files:**
- Create: `src/lib/scryfall.ts`
- Test: `tests/lib/scryfall.test.ts` (fixtures en `tests/fixtures/scryfall/*.json`: carta normal, carta de dos caras, respuesta 404)

**Interfaces:**
- Produces:
  - `type CardData` = columnas de `cards` (camelCase) sin timestamps.
  - `mapScryfallCard(raw: unknown): CardData`
  - `autocomplete(q: string): Promise<string[]>` — `[]` si `q.length < 2`.
  - `searchPrints(name: string): Promise<CardData[]>` — `/cards/search?q=!"<name>"&unique=prints&order=released`; 404 → `[]`.
  - `getCard(scryfallId: string): Promise<CardData>`
  - `class ScryfallError extends Error { status: number }` para 429/5xx.

- [ ] **Step 1:** Tests: `mapScryfallCard` de la carta normal da `setCode`, `rarity`, `colors`, `imageNormal`, `priceUsd` como string o null; la de dos caras toma imágenes de `card_faces[0]` y `colors` de la unión de caras si no hay `colors` arriba; `searchPrints` con fetch simulado devolviendo 404 → `[]`; con 429 → lanza `ScryfallError` con `status 429`; los headers enviados incluyen `User-Agent` y `Accept`.
- [ ] **Step 2:** Correr `npx vitest run tests/lib/scryfall.test.ts` → FAIL.
- [ ] **Step 3:** Implementar en `src/lib/scryfall.ts` (fetch con `next: { revalidate: 86400 }` en búsquedas).
- [ ] **Step 4:** Correr → PASS.

### Task 3: Repositorio de la colección (BD)

**Files:**
- Create: `src/lib/collection.ts`, `src/lib/filters.ts`
- Test: `tests/lib/collection.test.ts`, `tests/lib/filters.test.ts`

**Interfaces:**
- Consumes: `db`, tablas (Task 1); `CardData` (Task 2).
- Produces:
  - `type CollectionFilters = { q?: string; colors?: string[]; set?: string; rarity?: string; type?: string; sort?: 'name'|'set'|'qty'|'price' }`
  - `parseFilters(searchParams: Record<string, string | string[] | undefined>): CollectionFilters` (en `filters.ts`, pura; `colors` llega como `"W,U"`).
  - `addToCollection(userId: string, card: CardData, opts: { finish: Finish; condition: Condition; language?: string; quantity: number }): Promise<{ quantity: number }>` — upsert de `cards` y upsert sumando cantidad.
  - `changeQuantity(userId: string, entryId: string, delta: number): Promise<number>` — devuelve la nueva cantidad; si queda ≤ 0 borra y devuelve 0; si la entrada no es del usuario devuelve 0 y no cambia nada.
  - `removeEntry(userId: string, entryId: string): Promise<void>`
  - `listCollection(userId: string, f: CollectionFilters): Promise<CollectionRow[]>` (`CollectionRow` = entrada + datos de la carta).
  - `collectionSummary(userId: string): Promise<{ total: number; distinct: number; valueUsd: number }>` — valor usa `price_usd_foil` para foil/etched y `price_usd` para nonfoil; nulls cuentan 0.
  - `listUserSets(userId: string): Promise<{ code: string; name: string }[]>` (para el select de expansión).

- [ ] **Step 1:** Tests de `parseFilters`: `{colors:'W,U'}` → `['W','U']`; valores desconocidos (`'X'`) se descartan; `sort` inválido → `'name'`.
- [ ] **Step 2:** Tests de BD (contra `mtg_test`, tablas truncadas en `beforeEach`):
  - agregar 2 + 3 de la misma combinación → una fila, cantidad 5; misma carta en foil → fila aparte.
  - `changeQuantity(+1)` → 6; `changeQuantity(-10)` → 0 y la fila ya no existe.
  - usuario B con el id de la entrada de A: `changeQuantity` y `removeEntry` no cambian la fila de A.
  - filtros: `colors ['U']` incluye una carta U y una UR; `['C']` solo incoloras; `['M']` solo multicolor; `q:'bolt'` encuentra "Lightning Bolt" sin importar mayúsculas; `set`, `rarity` y `type` (subcadena de `type_line`).
  - `collectionSummary` con 2 nonfoil a 1.50 y 1 foil a 10.00 → `{ total: 3, distinct: 2, valueUsd: 13 }`.
- [ ] **Step 3:** Correr `npm test` → FAIL.
- [ ] **Step 4:** Implementar. Colores con operadores de arrays de Postgres (`colors @> ARRAY[...]`, `cardinality(colors) = 0`, `cardinality(colors) > 1`).
- [ ] **Step 5:** Correr `npm test` → PASS.

### Task 4: Autenticación (registro, login, protección de rutas)

**Files:**
- Create: `src/auth.ts`, `src/app/api/auth/[...nextauth]/route.ts`, `src/proxy.ts` (Next 16 usa `proxy.ts` en lugar de `middleware.ts`; si la versión instalada aún usa `middleware.ts`, usar ese), `src/lib/users.ts`, `src/app/(auth)/login/page.tsx`, `src/app/(auth)/register/page.tsx`, `src/app/(auth)/actions.ts`
- Test: `tests/lib/users.test.ts`

**Interfaces:**
- Produces:
  - `createUser(email: string, password: string, name?: string): Promise<{ id: string } | { error: 'EMAIL_TAKEN' }>`
  - `verifyUser(email: string, password: string): Promise<{ id: string; email: string; name: string | null } | null>`
  - `auth()`, `signIn`, `signOut` exportados de `@/auth`; `session.user.id` disponible.
  - `requireUserId(): Promise<string>` en `@/auth` — redirige a `/login` si no hay sesión.

- [ ] **Step 1:** Tests: registrar `" Ana@Mail.com "` y luego `verifyUser("ana@mail.com", pwd)` → usuario; contraseña errada → null; registrar de nuevo el mismo email con otra capitalización → `EMAIL_TAKEN`; contraseña < 8 caracteres rechazada por el esquema zod de la action.
- [ ] **Step 2:** Correr → FAIL. Implementar `users.ts` (bcryptjs, costo 10) → PASS.
- [ ] **Step 3:** Configurar Auth.js (Credentials con `verifyUser`, `session: { strategy: 'jwt' }`, callbacks que copian `id` al token y a la sesión), proxy que manda a `/login` todo salvo `/login`, `/register`, `/api/auth` y estáticos; `/` redirige a `/collection`.
- [ ] **Step 4:** Páginas de login y registro con Server Actions y errores visibles. Verificar a mano con `npm run dev`: registrar, cerrar sesión, iniciar sesión.

### Task 5: Pantalla de colección

**Files:**
- Create: `src/app/(app)/layout.tsx` (barra con nombre de usuario, enlaces Colección / Agregar, Salir), `src/app/(app)/collection/page.tsx`, `src/app/(app)/collection/actions.ts`, `src/components/CardTile.tsx`, `src/components/FilterBar.tsx`, `src/components/SummaryBar.tsx`, `src/components/ManaChips.tsx`

**Interfaces:**
- Consumes: `requireUserId`, `listCollection`, `collectionSummary`, `listUserSets`, `parseFilters`, `changeQuantity`, `removeEntry`.
- Produces: Server Actions `incrementAction(entryId)`, `decrementAction(entryId)`, `removeAction(entryId)` que llaman `revalidatePath('/collection')`.

- [ ] **Step 1:** Antes de diseñar, cargar `ui-ux-pro-max` y `frontend-design`; definir paleta y tipografía en `globals.css` (`@theme` de Tailwind 4).
- [ ] **Step 2:** Página server que lee `searchParams`, muestra `SummaryBar` (total, distintas, valor USD), `FilterBar` (client: búsqueda con debounce que actualiza la URL, chips W U B R G C M, select de expansión, rareza, tipo, orden) y la grilla de `CardTile` (imagen `imageSmall`, nombre, set + número, etiqueta de acabado/estado, precio o "—", botones − / + / borrar con confirmación).
- [ ] **Step 3:** Estado vacío: sin cartas → mensaje y botón a `/add`; con filtros sin resultados → "Ninguna carta coincide" y enlace para limpiar filtros.
- [ ] **Step 4:** `npm run build` sin errores de tipos.

### Task 6: Pantalla de agregar cartas

**Files:**
- Create: `src/app/(app)/add/page.tsx`, `src/app/(app)/add/actions.ts`, `src/components/CardSearch.tsx`, `src/components/PrintPicker.tsx`, `src/app/api/scryfall/autocomplete/route.ts`, `src/app/api/scryfall/prints/route.ts`

**Interfaces:**
- Consumes: `autocomplete`, `searchPrints`, `getCard`, `addToCollection`, `requireUserId`.
- Produces: Server Action `addCardAction(input: { scryfallId: string; finish: Finish; condition: Condition; quantity: number })` → `{ ok: true; quantity: number; name: string } | { ok: false; error: string }`. Toma los datos de la carta con `getCard` en el servidor (no confía en datos del cliente). Las rutas `/api/scryfall/*` exigen sesión.

- [ ] **Step 1:** `CardSearch` (client): input con autocompletar (debounce 250 ms, navegación con teclado ↑ ↓ Enter), al elegir carga las impresiones.
- [ ] **Step 2:** `PrintPicker`: grilla de impresiones (imagen, set, número, año, precio); al elegir, formulario con acabado (solo los que la impresión tiene en `finishes`), estado (por defecto NM), cantidad (por defecto 1).
- [ ] **Step 3:** Al agregar: aviso "Agregaste 2 × Lightning Bolt (M11) — ahora tienes 5", el formulario se reinicia y el foco vuelve al buscador. El botón se deshabilita mientras la action está en curso. Errores de Scryfall muestran "Scryfall no responde, intenta de nuevo".
- [ ] **Step 4:** `npm run build` sin errores.

### Task 7: QA con Playwright y despliegue

**Files:**
- Create: `tests/e2e/flow.mjs` (playwright-core con el Chromium de `~/.cache/ms-playwright/chromium-1228/chrome-linux64/chrome`), `README.md` (cómo correr en local y desplegar)

- [ ] **Step 1:** Script E2E contra `npm run dev`: registrar usuario nuevo → `/collection` vacía → `/add` buscar "Lightning Bolt", elegir una impresión, agregar 2 → agregar 1 más de la misma → `/collection` muestra 1 carta con cantidad 3 → filtro color R la muestra, filtro U no → − hasta borrarla. Capturas en el scratchpad. Revisar las capturas en móvil (390 px) y escritorio.
- [ ] **Step 2:** Segundo usuario no ve las cartas del primero.
- [ ] **Step 3:** README con: `npm run db:up`, `npm run db:push`, `npm run dev`; despliegue en Vercel: importar proyecto, agregar Neon desde Storage (crea `DATABASE_URL`), definir `AUTH_SECRET` (`npx auth secret`), correr `npm run db:push` con la URL de Neon una vez.
- [ ] **Step 4:** `npm test` y `npm run build` en verde; reportar resultados reales.
