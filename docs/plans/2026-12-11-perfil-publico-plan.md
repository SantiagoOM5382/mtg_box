# Perfil público del gabinete: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cada usuario puede publicar su gabinete en `/u/[apodo]`, con su mazo destacado, sus cartas para cambio y un botón de contacto. Hay un directorio `/jugadores`.

**Architecture:** Las rutas públicas viven en la misma app Next y el `proxy` las deja pasar sin sesión. Una capa `src/lib/public.ts` arma toda la lectura pública y nunca devuelve columnas privadas. La configuración se guarda en columnas nuevas de `users` y en `collection_entries.for_trade`.

**Tech Stack:** Next.js 16.5 App Router, React 19, Tailwind 4, Drizzle 0.45 + postgres.js, Auth.js v5 beta, zod 4, vitest 5, playwright-core (E2E).

**Spec:** `docs/plans/2026-12-11-perfil-publico.md`

## Global Constraints

- Nunca hacer commits ni usar worktrees (regla del usuario). Los pasos "commit" de la plantilla se omiten.
- Toda la UI en español, con los tokens existentes de `src/app/globals.css` (felt, surface, brass…) y los componentes de `src/components/ui.tsx`. Los objetivos táctiles miden al menos 44 px.
- Leer la guía de `node_modules/next/dist/docs/` antes de usar una API de Next que no esté ya usada en el repo (por ejemplo `generateMetadata`).
- Las páginas públicas nunca muestran: email, `condition`, copias libres, en qué mazo está una copia, avisos de reglas. Los precios (y el orden por precio) solo con `show_prices`.
- Perfil inexistente o no público → `notFound()` (mismo 404 en ambos casos).
- Apodo: minúsculas, `^[a-z0-9_]{3,20}$`, único. Reservados: `admin, api, login, register, u, jugadores, perfil, decks, sets, add, collection`.
- `contact_url`: solo `https://`, 300 caracteres como máximo. `bio`: 160 como máximo. Los enlaces externos usan `target="_blank" rel="noopener noreferrer nofollow"`.
- Mensaje de WhatsApp: `Hola, vi tu {nombre} ({SET} #{número}) en Gabinete. ¿La cambias o la vendes?`
- Cambios de BD solo aditivos (`drizzle-kit push`): primero a la BD de pruebas (`npm run db:push:test`) y al final a Neon (`npm run db:push`).

## Review Focus

1. Un perfil que estuvo público y se desactiva: `/u/apodo`, sus mazos y su entrada en `/jugadores` desaparecen de inmediato (404 o ausencia). Esto incluye la URL directa de un mazo.
2. `/u/apodo/decks/<id>` con el id de un mazo de **otro** usuario público → 404, aunque ambos perfiles sean públicos.
3. Con `show_prices` falso, `?sort=price` en la URL pública se ignora, y ninguna respuesta (ni los metadatos) incluye precios.
4. Apodo con mayúsculas o espacios ("Alexis ") se normaliza. Si choca con otro sin importar mayúsculas, se rechaza con un mensaje, sin error 500 por la restricción única.
5. `contact_url` con `javascript:`, `http:` o texto suelto se rechaza. El enlace de WhatsApp conserva el número y agrega `text` sin romper parámetros existentes.

---

### Task 1: Esquema y reglas del perfil

**Files:**
- Modify: `src/db/schema.ts` (columnas en `users` y `collection_entries`)
- Create: `src/lib/profile.ts`
- Test: `tests/lib/profile.test.ts`

**Interfaces:**
- Produces:
  - Columnas de `users`: `handle` (text unique nullable), `isPublic` (bool default false), `formats` (text[] default `{}`), `contactUrl`, `bio` (text nullable), `showPrices` (bool default false), `featuredDeckId` (uuid nullable → `decks.id` on delete set null).
  - `collectionEntries.forTrade`: bool default false.
  - `RESERVED_HANDLES: readonly string[]`.
  - `normalizeHandle(raw: string): string`: trim y lowercase.
  - `whatsappLink(url: string, text: string): string | null`: devuelve null si la URL no es de WhatsApp.
  - `type ProfileInput = { handle: string; isPublic: boolean; formats: string[]; contactUrl: string; bio: string; showPrices: boolean; featuredDeckId: string | null }`.
  - `getProfile(userId): Promise<ProfileInput & { name: string | null }>`.
  - `updateProfile(userId, input: ProfileInput): Promise<{ ok: true } | { ok: false; field: keyof ProfileInput; error: string }>`.

- [ ] **Step 1: Write failing tests** in `tests/lib/profile.test.ts` (usa `resetDb` y `db` de `../setup-db`; agrega `TRUNCATE` sin cambios porque `users` ya está).
  - `normalizeHandle("  Alexis_ND ")` → `"alexis_nd"`.
  - `updateProfile`:
    - con handle `"ab"` → `{ ok:false, field:"handle" }`;
    - con `"login"` → reservado, `field:"handle"`;
    - `"Mi Apodo"` → inválido por el espacio;
    - un segundo usuario con `"ALEXIS"` cuando el primero tiene `"alexis"` → `{ ok:false, field:"handle", error: "Ese apodo ya está en uso." }`, sin lanzar excepción.
  - `isPublic:true` con handle vacío → `{ ok:false, field:"handle", error:"Elige un apodo para publicar tu gabinete." }`.
  - `contactUrl`:
    - `"javascript:alert(1)"`, `"http://x.com"` y `"hola"` → `field:"contactUrl"`;
    - `"https://wa.me/573001112233"` → ok;
    - `""` → guarda null.
  - `bio` de 161 caracteres → `field:"bio"`.
  - `formats: ["commander","vintage"]` → guarda solo `["commander"]`.
  - `featuredDeckId` de un mazo de otro usuario → `field:"featuredDeckId"`.
  - Al borrar el mazo destacado, `getProfile(...).featuredDeckId` queda null.
  - `whatsappLink`:
    - `("https://wa.me/573001112233", "Hola ñ")` → `"https://wa.me/573001112233?text=Hola%20%C3%B1"`;
    - `("https://api.whatsapp.com/send?phone=57300", "Hola")` → conserva `phone=57300` y agrega `text=Hola`;
    - `("https://instagram.com/x", "Hola")` → `null`.
- [ ] **Step 2: Run** `npx vitest run tests/lib/profile.test.ts`. Expected: FAIL (no se encuentra `@/lib/profile`).
- [ ] **Step 3: Implement.** Agrega las columnas en `schema.ts`. En `src/lib/profile.ts`, valida con zod y atrapa la violación de unicidad de Postgres (código `23505`) para traducirla en el error de apodo. `whatsappLink` usa `URL` + `searchParams.set("text", …)` y reconoce los hosts `wa.me` y `api.whatsapp.com`.
- [ ] **Step 4: Run** `npm run db:push:test && npx vitest run tests/lib/profile.test.ts`. Expected: PASS.

### Task 2: Cartas para cambio en Mi colección

**Files:**
- Modify: `src/lib/filters.ts`, `src/lib/collection.ts`, `src/lib/export.ts`
- Modify: `src/app/(app)/collection/actions.ts`, `src/components/CardTile.tsx`, `src/components/FilterBar.tsx`
- Test: `tests/lib/filters.test.ts`, `tests/lib/collection.test.ts`, `tests/lib/export.test.ts`

**Interfaces:**
- Consumes: `collectionEntries.forTrade` (Task 1).
- Produces:
  - `CollectionFilters.trade?: boolean` (`parseFilters({trade:"1"})` → `trade: true`).
  - `listCollection` rows incluyen `forTrade: boolean`.
  - `setForTrade(userId: string, entryId: string, value: boolean): Promise<void>`.
  - `setForTradeAction(id: string, value: boolean): Promise<void>`.
  - Columna Excel `"Para cambio o venta"` (`"Sí"` o `""`), insertada después de `"Mazos"`.

- [ ] **Step 1: Write failing tests:**
  - `parseFilters({ trade: "1" }).trade === true`, `parseFilters({}).trade` undefined;
  - `setForTrade` de otro usuario no cambia nada;
  - `listCollection(u, { trade: true })` devuelve solo las marcadas;
  - el export trae la columna nueva con `"Sí"` para la marcada.
- [ ] **Step 2: Run** `npx vitest run tests/lib`. Expected: FAIL en esos casos.
- [ ] **Step 3: Implement** lo anterior.
  - UI: en `CardTile`, un botón conmutador `aria-pressed` con el texto "La cambio / la vendo", y un sello de latón "Para cambio" sobre la imagen cuando está activo.
  - En `FilterBar`, un chip "Para cambio" que pone `trade=1`.
- [ ] **Step 4: Run** `npx vitest run && npx tsc --noEmit && npx eslint src tests`. Expected: todo pasa.

### Task 3: Capa de lectura pública

**Files:**
- Create: `src/lib/public.ts`
- Test: `tests/lib/public.test.ts`

**Interfaces:**
- Consumes: Task 1 y Task 2. Reusa los filtros de `CollectionFilters` (extrae `filterConditions` de `collection.ts` como `export function collectionWhere(userId, f): SQL[]` si hace falta).
- Produces:
  - `type PublicProfile = { userId: string; handle: string; name: string; formats: DeckFormat[]; bio: string | null; contactUrl: string | null; showPrices: boolean; featuredDeckId: string | null }`. Aquí `name` es el nombre, o el apodo si no hay nombre.
  - `getPublicProfile(handle: string): Promise<PublicProfile | null>`: null si no existe o no es público; busca por `normalizeHandle`.
  - `listPublicCollection(p: PublicProfile, f: CollectionFilters): Promise<PublicCard[]>`:
    - agrupa por (carta, acabado, idioma);
    - `PublicCard = { key, name, printedName, setCode, setName, collectorNumber, rarity, finish, language, quantity, forTradeQuantity, imageNormal, unitPriceUsd: string | null }`;
    - con `p.showPrices` falso, `unitPriceUsd` es null y `sort:"price"` se trata como `"name"`.
  - `publicSummary(p): Promise<{ total: number; distinct: number; decks: number; valueUsd: string | null }>`.
  - `listPublicDecks(p)`: la forma de `listDecks`, sin nada privado.
  - `getPublicDeck(p, deckId)`: la forma de `getDeck` pero solo `{ id, name, format, cards: { zone, quantity, name, printedName, typeLine, setCode, collectorNumber, finish, language, imageSmall, imageNormal }[] }`. Devuelve null si el mazo no es de `p.userId`.
  - `listPlayers({ q?: string; page?: number }): Promise<{ players: { handle, name, formats, commanderImage: string | null, cards: number }[]; hasMore: boolean }>`:
    - solo perfiles públicos, 24 por página;
    - orden por `max(collection_entries.updated_at)` descendente y, si no tiene cartas, `users.created_at`;
    - `q` busca en nombre o apodo.
  - `shareImage(p): Promise<string | null>`: el comandante del mazo destacado; si no hay, la imagen de la entrada con `updated_at` más reciente.

- [ ] **Step 1: Write failing tests** (dos usuarios: A público con `show_prices:false`, B privado):
  - `getPublicProfile("b")` null; `getPublicProfile("A")` encuentra a A.
  - Mismo Bolt en NM ×2 (marcado para cambio) y LP ×1 de A → una sola fila `{ quantity: 3, forTradeQuantity: 2 }`.
  - `JSON.stringify` de cada resultado público de A no contiene `"@"` (email), `"NM"` ni `"LP"` (estado).
  - Con `show_prices:false`: `unitPriceUsd` null, `publicSummary.valueUsd` null y `sort:"price"` ordena por nombre. Con `show_prices:true` viene el precio.
  - `getPublicDeck(A, idDeMazoDeB)` null.
  - `listPlayers()` lista a A y no a B. Al poner A en privado, la lista queda vacía. `listPlayers({ q: "zzz" })` queda vacía.
- [ ] **Step 2: Run** `npx vitest run tests/lib/public.test.ts`. Expected: FAIL (no existe el módulo).
- [ ] **Step 3: Implement** `src/lib/public.ts`.
- [ ] **Step 4: Run** `npx vitest run`. Expected: PASS.

### Task 4: Rutas públicas, header y página de inicio

**Files:**
- Create: `src/lib/routes.ts`
- Modify: `src/proxy.ts`, `src/app/page.tsx`
- Create: `src/app/(public)/layout.tsx`
- Test: `tests/lib/routes.test.ts`

**Interfaces:**
- Produces:
  - `isPublicPath(pathname: string): boolean`: true para `/`, `/u/...`, `/jugadores` y `/jugadores/...`; false para `/login` y `/register` (esas siguen con su regla actual) y para todo lo demás.
  - El grupo `(public)` tiene un layout con header: logo "Gabinete" y "Jugadores". Si hay sesión, muestra "Mi colección" y "Mi perfil"; si no, "Entrar" y "Crear cuenta".

- [ ] **Step 1: Write failing test:**
  - `isPublicPath` con `/`, `/u/alexis`, `/u/alexis/decks/x`, `/jugadores` y `/jugadores?q=a` (solo el pathname `/jugadores`) → true;
  - con `/collection`, `/perfil`, `/user` y `/uploads` → false.
- [ ] **Step 2: Run** `npx vitest run tests/lib/routes.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - En `proxy.ts`, si `isPublicPath`, usa `NextResponse.next()` sin redirigir.
  - `src/app/page.tsx` pasa a ser público:
    - con sesión → `redirect("/collection")`;
    - sin sesión → presentación corta con "Entrar", "Crear cuenta" y "Ver jugadores".
- [ ] **Step 4: Run** `npx vitest run && npx tsc --noEmit`. Expected: PASS.

### Task 5: Pantalla "Mi perfil"

**Files:**
- Create: `src/app/(app)/perfil/page.tsx`, `src/app/(app)/perfil/ProfileForm.tsx`, `src/app/(app)/perfil/actions.ts`
- Modify: `src/app/(app)/NavLinks.tsx` (agrega "Mi perfil")

**Interfaces:**
- Consumes: `getProfile`, `updateProfile` (Task 1); `listDecks` (decks.ts).
- Produces: `saveProfileAction(prev, form: FormData): Promise<{ ok?: true; field?: string; error?: string }>`.

- [ ] **Step 1: Implement:**
  - Formulario con `useActionState` y estos campos:
    - Apodo (con vista del enlace `/u/{apodo}`);
    - interruptor "Hacer público mi gabinete";
    - casillas de formato;
    - URL de contacto (hint: "Tu Instagram, Facebook o WhatsApp (https://wa.me/57…)");
    - frase (contador de 160);
    - "Mostrar precios";
    - select "Mazo destacado" (opción "Ninguno").
  - El error se muestra junto a su campo. Al guardar público, aparece "Tu gabinete está en /u/{apodo}" con "Copiar enlace" y "Ver mi perfil público".
  - `revalidatePath` de `/perfil` y `/u/{apodo}`.
- [ ] **Step 2: Verify:** `npx tsc --noEmit && npx eslint src`. Expected: sin errores. El flujo se prueba en Task 8.

### Task 6: Páginas públicas del perfil y del mazo

**Files:**
- Create: `src/app/(public)/u/[handle]/page.tsx`, `src/app/(public)/u/[handle]/decks/[id]/page.tsx`
- Create: `src/components/PublicCardTile.tsx`, `src/components/ContactButton.tsx`
- Modify: `src/components/FilterBar.tsx` (prop `allowPriceSort?: boolean`, por defecto true; prop `basePath` si hiciera falta)

**Interfaces:**
- Consumes: Task 3 (`getPublicProfile`, `listPublicCollection`, `publicSummary`, `listPublicDecks`, `getPublicDeck`, `shareImage`) y `whatsappLink` (Task 1).
- Produces: `ContactButton({ contactUrl, message?: string, label })`, un componente cliente:
  - si `whatsappLink` devuelve un enlace, lo abre;
  - si no, abre `contactUrl` y muestra el mensaje con "Copiar mensaje".

- [ ] **Step 1: Implement `/u/[handle]`** según la sección "Pantallas → Públicas" del spec.
  - Pestañas por `?tab=coleccion|cambio|mazos`; la de cambio fuerza `trade: true`.
  - `generateMetadata`:
    - título "Gabinete de {name}", `openGraph.images` con `shareImage`;
    - si el perfil no es público, metadatos genéricos "Gabinete".
  - Mazo destacado: en Commander, la imagen del comandante con "Juega Commander con {comandante}"; en Standard, el nombre del mazo y su conteo.
- [ ] **Step 2: Implement `/u/[handle]/decks/[id]`:** lista agrupada por tipo, igual que `/decks/[id]`. Sin controles ni avisos. Enlace de vuelta al perfil.
- [ ] **Step 3: Verify:** `npx tsc --noEmit && npx eslint src && npm run build`. Expected: build OK, con `/u/[handle]` y `/jugadores` como dinámicas.

### Task 7: Directorio `/jugadores`

**Files:**
- Create: `src/app/(public)/jugadores/page.tsx`

**Interfaces:**
- Consumes: `listPlayers` (Task 3).

- [ ] **Step 1: Implement:**
  - buscador (form GET `?q=`);
  - grilla de tarjetas: imagen del comandante o la inicial del nombre, nombre, `@apodo`, formatos y nº de cartas, con enlace a `/u/{apodo}`;
  - "Ver más" con `?page=N+1` cuando `hasMore`;
  - estado vacío: "Todavía no hay gabinetes públicos." con enlace a crear cuenta.
- [ ] **Step 2: Verify:** `npm run build`. Expected: OK.

### Task 8: E2E, Neon y revisión visual

**Files:**
- Modify: `tests/e2e/flow.mjs`, `README.md` (sección corta "Perfil público")

- [ ] **Step 1: Agregar al E2E** después del bloque de mazos (usuario A, con el Mazo 1 que ya existe):
  - **Configurar el perfil** en `/perfil`:
    - apodo `"login"` muestra el error de reservado;
    - luego apodo `a{stamp}`, público, Commander, contacto `https://wa.me/573001112233`, frase, mazo destacado "Mazo 1"; guardar.
  - **Marcar para cambio:** en `/collection`, marcar Counterspell como "La cambio / la vendo".
  - **Ver sin sesión** en un contexto nuevo, `/u/a{stamp}`:
    - se ve la frase y Counterspell con el sello "Para cambio";
    - el texto de la página no contiene el email ni "NM";
    - el enlace "Preguntar por esta carta" tiene `href` con `wa.me/573001112233?text=` y `Counterspell`.
  - **Directorio y mazo:** `/jugadores` lista el perfil; `/u/a{stamp}/decks/{id}` muestra Counterspell.
  - **Desactivar:** con A, desactivar público; sin sesión, `/u/a{stamp}` responde 404 y `/jugadores` no lo lista.
  - **Capturas** de `/u/...` en escritorio y en móvil (390 px, sin scroll horizontal) y de `/jugadores`.
- [ ] **Step 2: Run:**
  ```
  npm run build && npx next start -p 3100
  BASE_URL=http://localhost:3100 SHOTS=<scratchpad>/shots node tests/e2e/flow.mjs
  ```
  Expected: `E2E OK`. Revisar las capturas.
- [ ] **Step 3: Neon:** `npm run db:push`. Expected: "Changes applied". Después, borrar los usuarios `@test.com` con el script de limpieza y comprobar que la cuenta real sigue intacta.
- [ ] **Step 4: Final:** `npx vitest run && npx tsc --noEmit && npx eslint src tests`. Expected: todo pasa.
