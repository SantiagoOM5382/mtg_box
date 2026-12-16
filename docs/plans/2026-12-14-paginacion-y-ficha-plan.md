# Paginación, volver arriba e idioma en la ficha: plan de implementación

> **Para agentes:** SUB-SKILL REQUERIDA: superpowers:executing-plans (el dueño ejecuta en línea). Pasos con
> casillas (`- [ ]`).

**Goal:** Listas paginadas (60 por página) en colección, perfil público y jugadores; botón "Volver arriba";
selector de idioma del texto en la ficha con búsqueda en otras ediciones.

**Architecture:** Helpers puros de paginación en `src/lib/pagination.ts`; consultas con `limit/offset` y
`count(*) over()` junto a las actuales (que siguen para `/sets` y pruebas); un `Pager` de servidor con enlaces.
El idioma se resuelve en `getCardDetail` (misma edición → otra edición vía `/cards/search`) y la ficha pide un
segundo detalle solo para el texto.

**Tech Stack:** Next.js 16.5, React 19.3, Tailwind 4, Drizzle + postgres.js, Vitest, E2E con playwright-core.

**Spec:** [2026-12-14-paginacion-y-ficha.md](2026-12-14-paginacion-y-ficha.md)

## Global Constraints

- **No hacer commits**: cada paso "Commit" es "dejar en el working tree".
- Texto visible en español. Tokens de `globals.css` y componentes de `ui.tsx`; leer `craft-floor.md` antes de UI.
- Objetivos táctiles ≥ 44 px, foco visible, AA, `prefers-reduced-motion`.
- Páginas públicas: nada de email, estado, mazos ni precios ocultos.
- `searchParams` es `Promise` (Next 16).
- Docker apagado: las pruebas de BD se escriben y se verifican con un script de solo lectura contra Neon; se
  dice al cerrar. No-BD: `npx vitest run $(grep -L "setup-db" tests/lib/*.test.ts)`.
- E2E (`scratchpad/e2e.sh`) sigue en verde; después, limpieza de usuarios `@test.com`.

## Review Focus

1. **`?page=` basura o enorme** (`abc`, `-3`, `99999`): página 1 o la última, nunca error ni lista vacía con
   cartas existentes. Prueba en Tarea 1 (`parsePage`) y Tarea 3 (clamp en la página).
2. **Filtro que deja menos resultados estando en página 3**: vuelve a la 1. Prueba E2E en Tarea 3.
3. **Carta sin ninguna edición en el idioma elegido**: aviso y texto en inglés, sin quedarse cargando. Prueba
   en Tarea 5 (`getCardDetail` con búsqueda 404) y Tarea 6.
4. **Texto de otra edición con distinta disposición de caras**: imágenes de la copia intactas (no usar las de
   otra edición). Prueba en Tarea 5 (`mapCardDetail` con `textSource`).
5. **Botón volver arriba tapando la barra inferior móvil o el visor**: queda por encima de la barra y oculto
   bajo el `<dialog>` modal. Captura 390 px en Tarea 4.

---

### Task 1: Helpers de paginación

**Files:** Create `src/lib/pagination.ts`, `tests/lib/pagination.test.ts`

**Interfaces — Produces:**
- `PAGE_SIZE = 60`
- `parsePage(v: string | string[] | undefined): number` → entero ≥ 1 (basura → 1), tope 10000.
- `pageCount(total: number, size = PAGE_SIZE): number` → ≥ 1.
- `pageWindow(page: number, count: number): (number | "…")[]` → siempre 1 y `count`, la actual ±1, "…" en
  saltos. Ej.: `(1,1)→[1]`, `(1,4)→[1,2,3,4]`, `(5,10)→[1,"…",4,5,6,"…",10]`, `(1,10)→[1,2,"…",10]`,
  `(10,10)→[1,"…",9,10]`, `(3,10)→[1,2,3,4,"…",10]`.

- [ ] Prueba con esos casos + `parsePage("abc")=1`, `parsePage("-3")=1`, `parsePage(["2","5"])=2`,
  `parsePage("2.7")=2`, `pageCount(0)=1`, `pageCount(61)=2`. Verla fallar.
- [ ] Implementar; verla pasar.

### Task 2: Consultas paginadas

**Files:** Modify `src/lib/collection.ts`, `src/lib/public.ts`; tests en `tests/lib/collection.test.ts`,
`tests/lib/public.test.ts` (BD).

**Interfaces — Produces:**
- `listCollectionPage(userId, f, page): Promise<{ rows: CollectionRow[]; total: number; page: number; pages: number }>`
- `listPublicCollectionPage(p, f, page): Promise<{ rows: PublicCard[]; total; page; pages }>`
- `countPublicTrade(p): Promise<number>`
- `listPlayers` devuelve además `total` y `pages` (y `page` efectiva).
- `page` devuelta = `min(page pedida, pages)`. Si la pedida pasa de `pages`, se vuelve a consultar con la última.

Las funciones actuales (`listCollection`, `listPublicCollection`) quedan con la misma firma, construidas sobre el
mismo query interno sin límite.

- [ ] Pruebas BD (no corren sin Docker): con 2 cartas, `page` 9 → `page=1`, `pages=1`, las 2 filas y
  `total=2`; `countPublicTrade(p)` = largo de `listPublicCollection(p, { trade: true })`.
- [ ] Implementar con `.limit(PAGE_SIZE).offset((page-1)*PAGE_SIZE)` y `total: sql<number>\`count(*) over()\``.
- [ ] Verificar contra Neon en solo lectura: usuario `dacelei` → página 1 trae 60, `total` = filas sin límite,
  página 99 → última página.

### Task 3: Paginador en las páginas

**Files:** Create `src/components/Pager.tsx`; modify `src/app/(app)/collection/page.tsx`,
`src/app/(public)/u/[handle]/page.tsx`, `src/app/(public)/jugadores/page.tsx`, `src/components/FilterBar.tsx`,
`tests/e2e/flow.mjs`.

**Interfaces — Consumes:** Task 1 y 2. **Produces:** `Pager` (componente de servidor) con
`{ page: number; pages: number; path: string; params: Record<string, string> }`; arma `?…&page=N` (sin `page`
en la 1). `<nav aria-label="Páginas">`, enlace actual con `aria-current="page"`, "Anterior"/"Siguiente"
deshabilitados en los bordes, ≥ 44 px. No se pinta si `pages === 1`.

- [ ] E2E (perfil público real `/u/dacelei`, que tiene > 60 entradas): hay `nav[aria-label=Páginas]`; la página
  1 muestra 60 tarjetas; clic en "2" → URL con `page=2` y otras tarjetas; escribir en el buscador estando en
  `page=2` → la URL pierde `page`; `?page=abc` carga la 1; `/jugadores` no muestra "Ver más". Verlas fallar.
- [ ] `FilterBar.update()` borra `page` en cada cambio.
- [ ] Usar `listCollectionPage` / `listPublicCollectionPage` / `countPublicTrade` / `listPlayers` paginado;
  "N entradas" usa `total`; `Pager` al final de la rejilla.
- [ ] E2E en verde; capturas 1440 y 390.

### Task 4: Volver arriba

**Files:** Create `src/components/BackToTop.tsx` (cliente); modify `src/app/layout.tsx`; `tests/e2e/flow.mjs`.

- Botón `aria-label="Volver arriba"`, visible cuando `scrollY > 1.5 × innerHeight` (scroll pasivo + rAF),
  `fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] sm:bottom-6 z-30` (bajo el `<dialog>` modal y
  bajo la barra z-40 en apilamiento, pero sin solaparla). `scrollTo({top:0, behavior})` con `auto` si
  `prefers-reduced-motion`. Oculto con `inert`/fuera del árbol de foco cuando no se ve.
- [ ] E2E: en `/u/dacelei` no hay botón al cargar; tras bajar 3 pantallas aparece; clic → `scrollY` 0. Verla
  fallar, implementar, verla pasar. Captura 390 px con la barra inferior.

### Task 5: Idioma en el servidor

**Files:** Modify `src/lib/card-detail.ts`, `src/lib/scryfall.ts`; tests `tests/lib/card-detail.test.ts`.

**Interfaces — Produces:** `CardDetail.textSource: { setCode: string; setName: string } | null` (no null solo si
el texto viene de otra edición). `mapCardDetail(raw, localized)` pone `textSource` y **no usa las imágenes
localizadas** cuando `localized.set`/`collector_number` difieren de `raw`.

- [ ] Pruebas: (a) misma edición → `textSource` null (las actuales siguen); (b) `getCardDetail(id,"es")` con
  misma edición 404 y búsqueda con resultado de otra edición → `lang="es"`, `printedText` de la otra,
  imágenes inglesas, `textSource={setCode, setName}`; la URL de búsqueda contiene `oracleid:` y `lang:es`;
  (c) búsqueda 404 → `lang="en"`, `textSource` null. Verlas fallar.
- [ ] Implementar: si la misma edición devuelve null, `request(\`${API}/cards/search?q=${encodeURIComponent(\`oracleid:${oracle_id} lang:${lang}\`)}&unique=prints&order=released&dir=desc\`)`
  y tomar el primer `data[]` con `printed_text` (o el primero). Errores → null (sigue en inglés).

### Task 6: Selector de idioma en la ficha

**Files:** Modify `src/components/viewer/CardViewer.tsx`; `tests/e2e/flow.mjs`.

- `textLang` = `localStorage["gabinete:idioma-texto"]` si es `isCardLang`, si no `item.lang`. Guardar al
  cambiar. Dos `useDetail`: el de `item.lang` para imagen, expansión, precio y legalidad (como hoy) y el de
  `textLang` para las caras (misma clave y caché si coinciden).
- Encima de las caras: `<label>Texto en <select>` con `CARD_LANGS` y `LANGUAGE_LABEL`. Mientras carga el
  texto, esqueleto solo en las caras.
- Texto: `textLang === "en"` → oracle; si el detalle del texto trae `lang === textLang` → impreso (fallback al
  oracle si una cara no trae `printedText`); si no → aviso "Scryfall no tiene esta carta en {idioma}; se muestra
  en inglés." y oracle. Con `textSource`, nota "Texto de la edición {setName}".
- Nombre traducido: `FaceText` muestra el encabezado también cuando el nombre impreso difiere del título.
- Se quita el botón "Ver en inglés / Ver en español".
- [ ] E2E: abrir Lightning Bolt (copia en inglés) → elegir Español → aparece "Relámpago" en el texto; cerrar y
  abrir otra carta → el selector sigue en Español; volver a English. Verla fallar, implementar, verla pasar.

### Task 7: Cierre

- [ ] `npx tsc --noEmit`, `npx eslint .`, vitest sin BD, E2E completo, limpieza de usuarios de prueba.
- [ ] Capturas revisadas (colección, perfil 390/1440, ficha con selector).
