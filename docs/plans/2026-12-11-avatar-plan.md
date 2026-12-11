# Avatar con el arte de una carta: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Cada usuario elige como avatar el arte de cualquier carta de Magic. El avatar se ve en el perfil público, en la píldora flotante, en `/jugadores` y en el menú de la app.

**Architecture:** Tres columnas nuevas en `users`. `setAvatar` consulta la carta a Scryfall en el servidor y guarda el recorte de arte. La capa pública devuelve `avatarUrl`, ya resuelto con su respaldo. Un único componente `Avatar` lo dibuja en todos los lugares.

**Tech Stack:** Next 16.5, Drizzle, vitest y playwright-core, igual que el resto del proyecto.

**Spec:** `docs/plans/2026-12-11-avatar.md`

## Global Constraints
- No se hacen commits ni se usan worktrees.
- Cambios de BD solo aditivos: primero a la BD de pruebas con `npm run db:push:test`. En Neon, los `alter table ... add column if not exists` se aplican a mano si `drizzle-kit push` pide truncar.
- Recorte de arte: la URL `imageNormal` de Scryfall con `/normal/` reemplazado por `/art_crop/`.
- Respaldo del avatar, en este orden: `avatar_url`, luego el recorte del comandante del mazo destacado, luego la inicial del nombre.
- Accesibilidad:
  - El avatar es decorativo (`alt=""`) cuando el nombre está al lado.
  - Los elementos táctiles miden al menos 44 px.
  - Los tokens de color y fuente son los de `globals.css`.

## Review Focus
1. `setAvatar` con un id que Scryfall no encuentra, o con una carta sin imagen: no cambia el avatar y devuelve un error legible (no un 500).
2. Una carta de dos caras (DFC) sin `image_uris` en la raíz debe usar la imagen de la cara frontal. `mapScryfallCard` ya lo resuelve; hay que comprobar que el recorte sale de ahí.
3. Quitar el avatar vuelve al respaldo (comandante o inicial) en todos los lugares.

---

### Task 1: Datos y `setAvatar`
**Files:** Modify `src/db/schema.ts`, `src/lib/profile.ts`. Test: `tests/lib/profile.test.ts`.

**Interfaces:**
- Produces:
  - Columnas de `users`: `avatarScryfallId` (uuid), `avatarUrl` (text) y `avatarName` (text), las tres nullable.
  - `artCrop(url: string): string`, en `src/lib/contact.ts`, el módulo puro.
  - `setAvatar(userId: string, scryfallId: string | null): Promise<{ ok: true } | { ok: false; error: string }>`.
  - `getProfile` devuelve además `avatarUrl` y `avatarName`.

- [ ] **Step 1: Tests**, con fetch simulado devolviendo `tests/fixtures/scryfall/normal.json`:
  - `setAvatar(a, id)` deja `avatarUrl` con `/art_crop/` y `avatarName` en "Lightning Bolt".
  - Con el fixture `dfc.json`, el recorte sale de la cara frontal.
  - Con `not-found.json` (404) devuelve `{ ok:false, error:"No encontramos esa carta." }` y el avatar anterior se conserva.
  - Con una carta sin imagen devuelve `{ ok:false, error:"Esa edición no tiene imagen." }`.
  - `setAvatar(a, null)` deja los tres campos en null.
  - `artCrop("https://cards.scryfall.io/normal/front/a/b/x.jpg?1")` devuelve `.../art_crop/front/a/b/x.jpg?1`.
- [ ] **Step 2:** Correr los tests y verlos fallar (RED).
- [ ] **Step 3:** Implementar con `getCard` de `scryfall.ts`, atrapando `ScryfallError`. Ejecutar `npm run db:push:test`.
- [ ] **Step 4:** `npx vitest run`, todo en verde.

### Task 2: Avatar en la lectura pública
**Files:** Modify `src/lib/public.ts`. Test: `tests/lib/public.test.ts`.

**Interfaces:**
- Produces:
  - `PublicProfile.avatarUrl: string | null`, ya resuelto: el avatar propio o el recorte del comandante destacado.
  - Los jugadores de `listPlayers` traen `avatarUrl: string | null` (igual de resuelto) en lugar de `commanderImage`.

- [ ] **Step 1: Tests:**
  - Sin avatar y con comandante destacado, `getPublicProfile(...).avatarUrl` contiene `/art_crop/`.
  - Con avatar, devuelve el avatar.
  - `listPlayers().players[0].avatarUrl` cumple lo mismo.
  - Sin nada, devuelve null.
- [ ] **Step 2:** Verlos fallar (RED).
- [ ] **Step 3:** Implementar. En `listPlayers` se usa `coalesce(avatar_url, recorte del comandante)`, con el reemplazo de la ruta hecho en SQL con `replace(..., '/normal/', '/art_crop/')`.
- [ ] **Step 4:** Todo en verde.

### Task 3: Componente `Avatar` y dónde se ve
**Files:**
- Create `src/components/Avatar.tsx`.
- Modify:
  - `src/components/StickyProfileBar.tsx`
  - `src/app/(public)/u/[handle]/page.tsx`
  - `src/app/(public)/jugadores/page.tsx`
  - `src/app/(app)/layout.tsx`
  - `src/app/(app)/NavLinks.tsx`

**Interfaces:**
- `Avatar({ url, name, size }: { url: string | null; name: string; size: "sm" | "md" | "lg" | "xl" })`:
  - Es un círculo con `ring-2 ring-brass`. Si no hay URL, muestra la inicial en latón sobre fieltro.
  - Usa `<img>` simple, con `loading="lazy"` excepto en `xl`.
  - Tamaños: sm 28 px, md 44 px, lg 64 px y xl 96 px.

- [ ] **Step 1:** Implementar y reemplazar en:
  - la cabecera del perfil (xl, junto al nombre),
  - la píldora (md, recibe `avatarUrl` en lugar de `commanderImage`),
  - `/jugadores` (lg),
  - el menú de la app (sm, junto a "Mi perfil"; el layout lee el avatar con `getProfile`).
- [ ] **Step 2:** `npx tsc --noEmit && npx eslint src`, sin errores.

### Task 4: Selector en Mi perfil
**Files:**
- Create `src/app/(app)/perfil/AvatarPicker.tsx`.
- Modify `src/app/(app)/perfil/actions.ts` y `src/app/(app)/perfil/page.tsx`.

**Interfaces:**
- Consumes:
  - `setAvatar` (Task 1);
  - `CardSearch` (`src/components/CardSearch.tsx`, combobox que ya existe; ver sus props);
  - `/api/scryfall/prints?name=`.
- Produces: `setAvatarAction(scryfallId: string | null): Promise<{ ok: true } | { ok: false; error: string }>`. Valida el uuid y revalida `/perfil`, `/u/{handle}`, `/jugadores` y el layout de la app.

- [ ] **Step 1:** Implementar la sección "Avatar":
  - Muestra el avatar actual (xl), el nombre de la carta y los botones "Cambiar avatar" y "Quitar avatar".
  - "Cambiar avatar" abre el buscador por nombre. Al elegir un nombre aparece la cuadrícula de ediciones: cada una es un botón redondo con su recorte, `aria-label="Usar el arte de {nombre} ({SET} #{n})"` y el código de expansión debajo.
  - Al tocar una edición se guarda y se muestra el aviso "Guardaste tu avatar." con `role="status"`.
- [ ] **Step 2:** `npx tsc --noEmit && npx eslint src && npm run build`, sin errores.

### Task 5: E2E y cierre
- [ ] **Step 1:** En `tests/e2e/flow.mjs`, dentro del bloque de perfil y antes de desactivarlo:
  - En `/perfil`, tocar "Cambiar avatar", buscar "Llanowar Elves" y elegir la primera edición; esperar "Guardaste tu avatar.".
  - Sin sesión, en `/u/{handle}`, comprobar que hay una imagen con `art_crop` en la cabecera.
  - En `/jugadores?q=`, comprobar que también hay una imagen con `art_crop`.
- [ ] **Step 2:** `npm run build`, levantar en el puerto :3100 y correr el E2E hasta ver `E2E OK`. Revisar las capturas.
- [ ] **Step 3:** Aplicar las columnas en Neon con `migrate`. Borrar los usuarios de prueba y comprobar que la cuenta real sigue igual.
- [ ] **Step 4:** Correr la suite completa, tsc y eslint, todo en verde.
