# Rediseño y ficha de carta: plan de implementación

> **Para agentes:** SUB-SKILL REQUERIDA: superpowers:executing-plans (elegida por el dueño: en línea). Los pasos
> usan casillas (`- [ ]`).

**Goal:** Que cada carta se pueda abrir en grande con todos sus datos y que todas las pantallas de Gabinete
luzcan el arte de las cartas, con navegación móvil de primera.

**Architecture:** Una ruta pública `/api/cards/[id]` trae de Scryfall el detalle de una carta (con el texto
impreso en el idioma de la copia). Un visor cliente (`<dialog>` nativo) se monta dentro de una "galería" que
recibe del servidor los ítems de la rejilla. El estado abierto vive en la URL (`?carta=<clave>`), así que se
puede compartir y el botón Atrás lo cierra. La animación usa `<ViewTransition>` de React 19.3, que en Next 16
se activa sola con `router.push`. Las pantallas se rehacen sobre los tokens existentes, ampliados.

**Tech Stack:** Next.js 16.5 App Router, React 19.3 (`ViewTransition`), Tailwind 4, Drizzle, Vitest y E2E con
playwright-core (`tests/e2e/flow.mjs`).

**Spec:** [2026-12-12-rediseno-y-ficha.md](2026-12-12-rediseno-y-ficha.md). Producto:
[PRODUCT.md](../../PRODUCT.md).

## Global Constraints

- **No hacer commits** (regla del dueño). Los pasos "Commit" de la skill se reemplazan por "dejar en el working
  tree".
- Todo el texto visible en español; nombres de cartas en su idioma impreso.
- Ampliar los tokens de `src/app/globals.css` y los componentes de `src/components/ui.tsx`; no reemplazarlos.
- Antes de tocar UI, leer `/home/analista_ti/.claude/skills/impeccable/reference/craft-floor.md` (una vez por
  sesión).
- Objetivos táctiles ≥ 44 px, foco visible, contraste AA y `prefers-reduced-motion` respetado.
- Imágenes de Scryfall sin recortar ni tapar: el marco de la carta se ve completo. `art_crop` solo como fondo
  o portada.
- Páginas públicas: nunca email, estado de la copia, en qué mazo está ni precios si `showPrices` es falso.
- Next 16: `params` y `searchParams` son `Promise`; leer `node_modules/next/dist/docs/` ante dudas de API.
- Las 64 comprobaciones de `tests/e2e/flow.mjs` siguen pasando. Si un texto visible cambia a propósito, se
  ajusta el selector y se anota la decisión en el ledger.
- Las pruebas de BD necesitan Docker (`npm run db:up`). Si está apagado, se corren las que no usan BD y se dice
  así al cerrar.
- Después de cada E2E contra Neon, correr `cleanup.mjs` del scratchpad (borra los usuarios `@test.com`).

## Review Focus

1. **Copia en español sin texto impreso en Scryfall.** Debe mostrar el texto en inglés, sin un bloque vacío ni
   el enlace "Ver en inglés". Prueba en Tarea 4: `mapCardDetail` con un localizado sin `printed_text`.
2. **Cartas de varias caras que comparten imagen** (split, aventura, flip). Solo hay botón "Voltear" cuando cada
   cara trae su propia imagen; si no, se listan las dos caras. Prueba en Tarea 4 con `dfc.json` y un caso
   split.
3. **Enlace `?carta=` que no está en la rejilla actual** (otra página o filtro). La página carga normal, con el
   visor cerrado y sin error. Prueba E2E en Tarea 7.
4. **Fugas en lo público.** El visor del perfil público no muestra estado, mazos ni precios ocultos. Los ítems
   se arman en el servidor sin esos campos. Prueba E2E en Tarea 7.
5. **Pantallas chicas.** En 390 px, el texto largo de reglas hace scroll dentro del visor. La barra inferior no
   tapa contenido ni la píldora flotante del perfil. Se comprueba con capturas en Tareas 3 y 16.

---

## Fase 1: Base

### Tarea 1: Símbolos de maná

**Files:**
- Create: `src/lib/symbols.ts`, `src/components/ManaText.tsx`
- Test: `tests/lib/symbols.test.ts`

**Interfaces:**
- Produce: `type Segment = { type: "text"; value: string } | { type: "symbol"; code: string; url: string; label: string }`;
  `parseSymbols(text: string): Segment[]`; `symbolUrl(code: string): string`;
  `<ManaCost cost: string | null size?: "sm" | "md" />`; `<RulesText text: string />`. Este último parte por
  `\n` en párrafos y pone el texto recordatorio `( … )` en cursiva atenuada.

- [ ] **Paso 1: pruebas que fallan.**
  - `parseSymbols("{2}{U}{U}")`: 3 símbolos con urls `…/card-symbols/2.svg`, `…/U.svg`, `…/U.svg`.
  - `symbolUrl("W/U")` termina en `/WU.svg`, `symbolUrl("2/W")` en `/2W.svg`, `symbolUrl("T")` en `/T.svg`.
  - `parseSymbols("{T}: Add {G}.")` da `[symbol T, text ": Add ", symbol G, text "."]`.
  - `label` en español: T → "girar", W → "maná blanco", U → "maná azul", B → "maná negro", R → "maná rojo",
    G → "maná verde", C → "maná incoloro", número → "N genérico", X → "X genérico". Cualquier otro → el código.
  - Texto sin símbolos → un solo segmento de texto.
- [ ] **Paso 2:** `npx vitest run tests/lib/symbols.test.ts`. Esperado: falla (módulo no existe).
- [ ] **Paso 3:** implementar. La base es `https://svgs.scryfall.io/card-symbols/` y el código va sin `/`.
  `ManaText.tsx` usa `<img>` (no `next/image`) de 1 em con `alt={label}`, alineado a la línea de texto.
- [ ] **Paso 4:** de nuevo la prueba. Esperado: pasa.

### Tarea 2: Tokens, imagen de carta e íconos

**Files:**
- Modify: `src/app/globals.css`, `src/components/ui.tsx`
- Create: `src/components/CardImage.tsx`, `src/components/icons.tsx`

**Interfaces:**
- Produce:
  - `<CardImage src: string | null alt: string name: string foil?: boolean sizes?: string priority?: boolean className?: string />`.
    Usa proporción 63/88, esquinas `rounded-[4.75%]` y la sombra `shadow-card`. Si `foil`, añade una capa
    `.foil-sheen`. Sin `src`, muestra un respaldo con el nombre.
  - En `ui.tsx`: `<Badge tone?: "brass" | "muted" | "ok">`, `<IconButton label: string>` (cuadrado de 44 px
    con `aria-label`) y `Button` con `size?: "md" | "sm"`. `sm` sigue midiendo 44 px de alto táctil.
  - `icons.tsx`: íconos de línea de 20 px con `aria-hidden`, `stroke="currentColor"` y trazo de 1.75:
    `IconCollection`, `IconSets`, `IconPlus`, `IconDeck`, `IconUser`, `IconSearch`, `IconFilter`, `IconClose`,
    `IconChevronLeft`, `IconChevronRight`, `IconFlip`, `IconExternal`, `IconDownload`, `IconSwap`.
- Tokens nuevos en `@theme`:
  - `--shadow-card`: dos capas cálidas.
  - `--color-veil`: felt-deep al 72 %.
  - `--color-felt-lamp`: brillo radial en latón al 8 %.
- Utilidades nuevas:
  - `.bg-lamp` (radial de latón arriba al centro sobre el fieltro);
  - `.foil-sheen` (degradado irisado que se desplaza en 6 s al pasar el mouse; quieto con movimiento reducido);
  - escala de tipo 12/14/16/18/22/28/36/48 vía `--text-*`;
  - `font-variant-numeric: tabular-nums` en `.tabular`.
- CSS de view transitions: `::view-transition-group(*)` con 320 ms y `cubic-bezier(.2,.8,.2,1)`. Con
  `prefers-reduced-motion`, `animation: none`.

- [ ] **Paso 1:** implementar. No hay lógica que probar en unidad.
- [ ] **Paso 2:** `npx tsc --noEmit && npx eslint src/components src/app/globals.css`. Esperado: sin errores.

### Tarea 3: Navegación

**Files:**
- Modify: `src/app/(app)/layout.tsx`, `src/app/(app)/NavLinks.tsx`, `src/app/(public)/layout.tsx`,
  `tests/e2e/flow.mjs`
- Create: `src/components/nav/AccountMenu.tsx`, `src/components/nav/MobileTabBar.tsx`

**Interfaces:**
- Produce:
  - `<AccountMenu name: string email: string | null avatarUrl: string | null handle: string | null isPublic: boolean />`:
    botón con el `Avatar` y nombre accesible "Cuenta". Abre un popover nativo (`popover` + `popovertarget`)
    con el nombre, el email, "Mi perfil", "Ver mi perfil público" (solo si es público) y el botón "Salir"
    (form con `logoutAction`).
  - `<MobileTabBar />`: cliente, usa `usePathname`. Barra fija inferior visible solo en `< sm`, con
    `pb-[env(safe-area-inset-bottom)]`. Pestañas: Colección, Expansiones, **Agregar** (círculo de latón
    central), Mazos y Perfil, cada una con `aria-current="page"` cuando está activa.
- Comportamiento:
  - En escritorio: logo, `NavLinks` (Mi colección, Expansiones, Mazos, Agregar cartas) y `AccountMenu` a la
    derecha. El email deja de verse suelto.
  - En móvil: arriba solo el logo y `AccountMenu`, abajo `MobileTabBar`. `main` lleva `pb-28` en móvil.
  - El layout público, con sesión, usa el mismo encabezado. Sin sesión: Jugadores, Entrar y Crear cuenta.
- [ ] **Paso 1: E2E primero.** En `flow.mjs`, donde hoy se hace clic en "Salir", primero abrir
  `getByRole("button", { name: "Cuenta" })`. Agregar `check`: en viewport de 390 × 844, la navegación con
  `aria-label="Navegación principal"` es visible y tiene 5 enlaces.
- [ ] **Paso 2:** implementar.
- [ ] **Paso 3:** `npm run build`, servidor en `:3100` con `.env.local` y
  `BASE_URL=http://localhost:3100 node tests/e2e/flow.mjs`. Esperado: todas las comprobaciones `ok`. Luego
  correr `cleanup.mjs`.
- [ ] **Paso 4:** capturas en 1440 y 390 de `/collection` y `/u/<handle>`. Revisar que la barra inferior no
  tape la píldora flotante; si choca, la píldora sube `bottom` en móvil.

---

## Fase 2: Ficha de carta

### Tarea 4: Detalle de carta desde Scryfall

**Files:**
- Create: `src/lib/card-detail.ts` (tipos y mapeo puros, seguros para el cliente)
- Modify: `src/lib/scryfall.ts`
- Test: `tests/lib/card-detail.test.ts`; fixtures `tests/fixtures/scryfall/split.json` y
  `tests/fixtures/scryfall/normal-es-sin-texto.json` (copias recortadas de respuestas reales)

**Interfaces:**
- Produce:
  ```ts
  type CardFace = {
    name: string; printedName: string | null; manaCost: string | null;
    typeLine: string | null; printedTypeLine: string | null;
    oracleText: string | null; printedText: string | null; flavorText: string | null;
    power: string | null; toughness: string | null; loyalty: string | null; defense: string | null;
    imageLarge: string | null; imageNormal: string | null; artCrop: string | null;
  };
  type CardDetail = {
    scryfallId: string; lang: string; layout: string; faces: CardFace[];
    flippable: boolean; // cada cara tiene su propia imagen
    setCode: string; setName: string; collectorNumber: string; rarity: string;
    artist: string | null; releasedAt: string | null;
    legalities: Record<string, string>;
    prices: { usd: string | null; usdFoil: string | null };
    scryfallUri: string | null;
  };
  mapCardDetail(raw: unknown, localized: unknown | null): CardDetail
  getCardDetail(scryfallId: string, lang?: string): Promise<CardDetail | null> // en scryfall.ts
  ```
- [ ] **Paso 1: pruebas que fallan** (`mapCardDetail` con fixtures):
  - `normal.json`: una cara, `manaCost` "{R}", `oracleText`, `flippable: false` e `imageLarge` con `/large/`.
  - `dfc.json`: dos caras, cada una con su imagen, y `flippable: true`.
  - `split.json`: dos caras sin imagen propia; `flippable: false` y las dos caras con la imagen de la carta.
  - `normal.json` + `normal-es.json` como localizado: `printedName`, `printedText` y `printedTypeLine` en
    español, e imágenes del localizado.
  - Localizado sin `printed_text`: `printedText` null; el resto igual que en inglés.
  - Localizado con `image_status: "placeholder"`: se quedan las imágenes inglesas.
  - `getCardDetail` con `fetch` simulado: `lang` "en" o vacío hace 1 llamada; "es" hace 2, la segunda a
    `/cards/{set}/{num}/es`. Si el 404 es del localizado, no rompe; si es de la carta, devuelve `null`.
- [ ] **Paso 2:** `npx vitest run tests/lib/card-detail.test.ts`. Esperado: falla.
- [ ] **Paso 3:** implementar. `getCardDetail` usa `request` con revalidación de 86400.
- [ ] **Paso 4:** de nuevo la prueba, más `tests/lib/scryfall.test.ts`. Esperado: pasan.

### Tarea 5: Ruta pública del detalle

**Files:**
- Create: `src/app/api/cards/[id]/route.ts`
- Modify: `src/lib/routes.ts`
- Test: `tests/lib/routes.test.ts`

**Interfaces:**
- Produce: `GET /api/cards/{scryfallId}?lang=xx` responde con:
  - 200 y `CardDetail`, con `Cache-Control: public, max-age=86400`;
  - 400 si el id no es UUID o `lang` no cumple `/^[a-z]{2,3}$/`;
  - 404 si la carta no existe;
  - 502 con `{ error: "Scryfall no responde, intenta de nuevo." }` ante `ScryfallError`.
- [ ] **Paso 1: prueba que falla.** `isPublicPath("/api/cards/abc")` es `true`; `isPublicPath("/api/export")` y
  `isPublicPath("/api/scryfall/prints")` siguen en `false`.
- [ ] **Paso 2:** correrla. Esperado: falla.
- [ ] **Paso 3:** implementar la ruta y la regla en `isPublicPath`.
- [ ] **Paso 4:** `npx vitest run tests/lib/routes.test.ts`. Esperado: pasa. Además
  `curl -s localhost:3000/api/cards/<id de Lightning Bolt>?lang=es` sin cookie devuelve 200 con `faces`.

### Tarea 6: Visor de cartas

**Files:**
- Create: `src/lib/viewer.ts`, `src/components/viewer/CardGallery.tsx`,
  `src/components/viewer/CardViewer.tsx`, `src/components/viewer/ViewerTrigger.tsx`
- Test: `tests/lib/viewer.test.ts`

**Interfaces:**
- Produce:
  ```ts
  type ViewerItem = {
    key: string; scryfallId: string; name: string; printedName: string | null;
    lang: string; finish: string; imageNormal: string | null;
    setCode: string; setName: string; collectorNumber: string;
    quantity?: number;
    owner?: { entryIds: string[]; forTrade: boolean; copies: { label: string; quantity: number }[];
              decks: { id: string; name: string; quantity: number }[] };
    public?: { forTradeQuantity: number; contactUrl: string | null; askText: string };
    showPrices: boolean;
  };
  neighbors(keys: string[], current: string): { prev: string | null; next: string | null }
  withCard(search: string, key: string | null): string // "?a=1&carta=k" o sin carta; conserva el resto
  ```
  - `<CardGallery items: ViewerItem[]>{children}</CardGallery>` es un proveedor cliente. Lee `carta` de
    `useSearchParams()`; si coincide con un ítem, monta `CardViewer`; si no, nada.
  - `<ViewerTrigger itemKey: string label: string>{children}</ViewerTrigger>` es un `<button>` que envuelve la
    `CardImage` dentro de `<ViewTransition name={"carta-" + key}>` y hace
    `router.push(withCard(...), { scroll: false })`.
- Comportamiento de `CardViewer`:
  - `<dialog>` con `showModal()` y `aria-labelledby` al nombre de la carta.
  - Cerrar con Esc o con el botón "Cerrar" hace `router.back()` si se abrió desde la página (bandera en
    estado); si se entró por enlace directo, `router.replace(withCard(s, null))`.
  - ← → y los botones "Carta anterior" y "Carta siguiente" usan `router.replace` con la clave vecina.
  - En móvil, deslizar más de 60 px en horizontal hace lo mismo.
  - Fondo: `artCrop` desenfocado (`blur-2xl`, `scale-110`) bajo `bg-veil`.
  - Izquierda: la imagen dentro del mismo `ViewTransition` (normal al instante, `large` al cargar). Inclinación
    3D de hasta 6° siguiendo el puntero, solo con `(hover: hover)` y sin movimiento reducido. Brillo si es foil.
    Botón "Voltear" si `flippable` (rotación Y con `backface-hidden`).
  - Derecha: nombre (printed + inglés), `ManaCost`, tipo, `RulesText` (impreso si existe, con el interruptor
    "Ver en inglés"), ambientación en cursiva, F/R o lealtad, expansión con `SetIcon`, número, rareza e
    ilustrador.
  - Legalidad en chips para commander, standard, pioneer, modern, legacy, vintage y pauper, en español: Legal,
    No legal, Prohibida, Restringida.
  - Precios solo si `showPrices`.
  - Bloque `owner`: copias, mazos con enlace y el interruptor "La cambio / la vendo", que llama a
    `setForTradeAction` para cada `entryId`.
  - Bloque `public`: "La cambia: N" y `ContactButton` "Preguntar por esta carta".
  - Enlace "Ver en Scryfall" con `rel="noreferrer"`.
  - Mientras carga, esqueletos; si falla, el mensaje "No se pudo cargar el texto." con el botón "Reintentar".
  - La respuesta de `/api/cards` se guarda por id y `lang` en un `Map` en memoria del módulo.
  - En móvil (`< md`) es una hoja a pantalla completa: imagen arriba a todo el ancho y datos debajo con scroll.
    En escritorio, dos columnas a `min(1100px, 94vw)`.
- [ ] **Paso 1: pruebas que fallan.**
  - `neighbors(["a","b","c"],"b")` da `{a,c}`; en los extremos da `null`.
  - Clave inexistente: los dos en `null`.
  - `withCard("?q=bolt&set=m11","x")` da `"?q=bolt&set=m11&carta=x"`.
  - `withCard("?q=bolt&carta=x", null)` da `"?q=bolt"`; `withCard("", null)` da `""` (o `"?"` normalizado a
    `""`).
- [ ] **Paso 2:** correrlas. Esperado: fallan.
- [ ] **Paso 3:** implementar `viewer.ts` y después los componentes.
- [ ] **Paso 4:** `npx vitest run tests/lib/viewer.test.ts && npx tsc --noEmit`. Esperado: limpio.

### Tarea 7: Conectar el visor en todas las rejillas

**Files:**
- Modify:
  - `src/app/(app)/collection/page.tsx`, `src/components/CardTile.tsx`,
    `src/components/PublicCardTile.tsx`;
  - `src/app/(public)/u/[handle]/page.tsx`, `src/app/(public)/u/[handle]/decks/[id]/page.tsx`;
  - `src/app/(app)/decks/[id]/page.tsx`, `src/app/(app)/decks/[id]/DeckCardItem.tsx`,
    `src/app/(app)/sets/[code]/page.tsx`;
  - `src/lib/decks.ts` (agregar `scryfallId` a `getDeck`), `src/lib/public.ts` (agregar `scryfallId` y
    `manaValue` a `getPublicDeck`);
  - `tests/e2e/flow.mjs`.
- Create: `src/lib/viewer-items.ts`, con constructores de `ViewerItem` del lado servidor:
  `fromCollectionRow(row, decks)`, `fromPublicCard(card, profile)`, `fromDeckCard(c, owner: boolean, profile?)`
  y `fromSetCard(card, quantity)`. Solo lo públicos copian los campos permitidos.

**Interfaces:**
- Consume: `ViewerItem`, `CardGallery`, `ViewerTrigger` (Tarea 6); `CardImage` (Tarea 2).
- Claves: entrada `id` en colección y mazo propio; `card.key` en el perfil público; la clave de fila de
  `getPublicDeck` en el mazo público; `scryfallId` en la expansión.
- [ ] **Paso 1: E2E que falla.** Agregar a `flow.mjs`:
  - En `/collection`, clic en la carta "Lightning Bolt":
    - aparece `getByRole("dialog", { name: /Lightning Bolt/ })`;
    - la URL contiene `carta=`;
    - el diálogo muestra la imagen con `alt="maná rojo"` y el chip "Commander" con "Legal".
  - ArrowRight cambia el nombre del diálogo; `page.goBack()` cierra el diálogo y la URL ya no tiene `carta=`.
  - Abrir `/collection?carta=no-existe`: carga sin diálogo y sin error.
  - En `/u/<handle>` sin sesión, abrir la carta marcada para cambio:
    - el diálogo tiene "Preguntar por esta carta";
    - no aparece ninguno de los textos "NM", "Near Mint" ni el nombre del mazo;
    - con precios ocultos no hay "US$".
  - En `/decks/<id>`, clic en una carta de la lista abre el diálogo.
- [ ] **Paso 2:** correr el E2E (`:3100`, build de producción). Esperado: falla en el primer paso nuevo.
- [ ] **Paso 3:** implementar.
- [ ] **Paso 4:** de nuevo el E2E. Esperado: todas las comprobaciones `ok`. Correr `cleanup.mjs`.

---

## Fase 3: Pantallas de uso

En cada tarea de esta fase:

- **Verificación:** `npx tsc --noEmit`, `npx eslint <archivos>`, el E2E completo en `:3100` y capturas a 1440 y
  390 de la pantalla. Se revisan en un solo lote antes de la siguiente tarea.
- **Sin pruebas de unidad:** no hay lógica nueva salvo donde se indica.
- **Selectores del E2E:** se conservan los nombres accesibles que usa ("Nombre", "Rojo", "Azul", "Para
  cambio", "La cambio / la vendo", "Quitar una copia de X", "Agregar una copia de X", "Exportar a Excel",
  "¿De qué carta?", "Ediciones de X", "Agregar a la colección", "Progreso de la expansión", "Me faltan…",
  "Crear mazo", "Borrar mazo", "Guardar perfil", "Cambiar avatar").

### Tarea 8: Mi colección

**Files:** Modify `src/app/(app)/collection/page.tsx`, `src/components/CardTile.tsx`,
`src/components/FilterBar.tsx`.

- **Cabecera:** título y cifras en una línea, con `.tabular`; "Exportar a Excel" como botón secundario con
  `IconDownload`.
- **FilterBar:**
  - En escritorio, una barra con búsqueda, pips de color, el chip "Para cambio" y los selectores de expansión,
    rareza, tipo y orden.
  - En móvil, búsqueda y pips visibles, y el botón "Filtros (N activos)" que abre un `<dialog>` hoja con los
    demás campos y "Ver resultados". La URL sigue siendo la fuente de verdad.
- **CardTile:**
  - La carta es un `ViewerTrigger`.
  - Debajo: nombre (con el printed), "SET · #n" en pequeño y las insignias `Badge` (Foil, idioma si no es
    inglés, Para cambio, "En N mazos").
  - Fila compacta: − cantidad + y un menú "Más" con "La cambio / la vendo" (el botón conserva su nombre y
    `aria-pressed`) y "Quitar".
  - La pestaña de latón con ×N se conserva: es la seña del gabinete.
- **Estados:**
  - Vacío: abanico de tres siluetas de carta y "Agregar mi primera carta".
  - Sin resultados: mensaje y el botón "Quitar filtros".
- **Rejilla:** 2, 3, 4, 5 y 6 columnas en sm, lg, xl y 2xl.

### Tarea 9: Agregar cartas

**Files:** Modify `src/app/(app)/add/AddCardFlow.tsx`, `src/app/(app)/add/page.tsx`,
`src/components/CardSearch.tsx`, `src/components/PrintPicker.tsx`.

- Buscador grande, con ícono, en la parte superior. Las sugerencias muestran una miniatura cuando la hay, el
  nombre impreso y el nombre en inglés.
- Al elegir, dos columnas en escritorio:
  - izquierda: la `CardImage` grande de la edición seleccionada, foil si se eligió foil;
  - derecha: la rejilla de ediciones (miniatura, `SetIcon`, set y número, año) como lista de radio accesible
    con el nombre "Ediciones de X"; cantidad, acabado, estado, idioma y "Agregar a la colección".
- En móvil todo va en una columna, con la vista previa reducida al 60 % del ancho.
- Confirmación: un aviso con la miniatura, "Agregaste N × Nombre" y el enlace "Ver en mi colección"
  (`/collection?carta=<entryId>`). Si la acción no devuelve el id, se agrega a la acción.

### Tarea 10: Expansiones

**Files:** Modify `src/app/(app)/sets/page.tsx`, `src/app/(app)/sets/[code]/page.tsx`,
`src/app/(app)/sets/[code]/loading.tsx`, `src/components/SetIcon.tsx`.

- **Lista:** tarjetas con `SetIcon` de 40 px, nombre, código y año. Barra de avance "Tienes X de Y". Ordenadas
  por avance, de mayor a menor. Si el total de la expansión no está disponible en la lista, se muestra solo la
  cantidad distinta sin barra; no se piden datos nuevos a Scryfall por tarjeta.
- **Una expansión:** cabecera con un anillo SVG de avance (el `role="progressbar"` existente conserva su
  nombre) y las pestañas Todas, Me faltan y Tengo. Las cartas que tienes van a color y abren el visor; las que
  faltan van atenuadas con el botón "Agregar". El esqueleto de `loading.tsx` usa la proporción de carta.

### Tarea 11: Mazos

**Files:**
- Modify: `src/app/(app)/decks/page.tsx`, `src/app/(app)/decks/[id]/page.tsx`,
  `src/app/(app)/decks/[id]/DeckHeader.tsx`, `src/app/(app)/decks/[id]/DeckCardItem.tsx`,
  `src/app/(app)/decks/[id]/AddFromCollection.tsx`, `src/app/(app)/decks/NewDeckForm.tsx`.
- Create: `src/lib/deck-stats.ts`.
- Test: `tests/lib/deck-stats.test.ts`.

**Interfaces:**
- Produce: `manaCurve(cards: { manaValue: number; typeLine: string; quantity: number }[]): number[]` (8
  posiciones, 0 a 6 y 7+; excluye tierras). `colorPips(cards: { colorIdentity: string[]; quantity: number }[]): Record<"W"|"U"|"B"|"R"|"G", number>`.
- [ ] **Pruebas que fallan primero:**
  - una tierra no cuenta;
  - manaValue 9 cae en la posición 7;
  - la cantidad multiplica;
  - una carta W/U suma a W y a U.
- **Lista de mazos:** portadas 5:3 con el `art_crop` del comandante (o el de la primera carta) bajo un velo, el
  nombre en Alegreya, el formato, "N/100" o "N/60", y los pips de identidad. "Nuevo mazo" es una tarjeta más.
- **Un mazo:**
  - Banner con el arte del comandante y la imagen del comandante a la izquierda.
  - Barra lateral con la curva de maná (barras de altura proporcional, sin librería de gráficos y con
    `aria-label` por barra), los colores, los avisos de legalidad y "Agregar de mi colección".
  - Lista por tipo con miniaturas. En escritorio, al pasar el mouse, aparece una vista flotante de la carta
    (solo con `(hover: hover)`). Clic en la miniatura abre el visor.

### Tarea 12: Mi perfil

**Files:** Modify `src/app/(app)/perfil/page.tsx`, `src/app/(app)/perfil/ProfileForm.tsx`,
`src/app/(app)/perfil/AvatarPicker.tsx`.

- Arriba, una vista previa en vivo de la cabecera pública: banner con el arte del avatar, el avatar, el nombre,
  @apodo y los formatos. Se actualiza mientras se escribe.
- Secciones con título:
  1. Avatar.
  2. Tu gabinete público: apodo, público y bio.
  3. Lo que juegas: formatos y mazo destacado.
  4. Contacto y precios.
- La barra "Guardar perfil" queda fija abajo (encima de la barra móvil) y muestra "Cambios sin guardar" cuando
  el formulario cambió.

---

## Fase 4: Pantallas públicas

### Tarea 13: Portada

**Files:**
- Modify: `src/app/(public)/page.tsx`, `src/lib/public.ts`.
- Test: `tests/lib/public.test.ts` (BD).

**Interfaces:**
- Produce: `showcaseCards(limit = 7): Promise<{ scryfallId: string; name: string; imageNormal: string }[]>`.
  Toma cartas con imagen de colecciones públicas: primero las de mayor precio y sin repetir `oracle_id`. Si
  no hay perfiles públicos, toma cualquier carta guardada. Sin precios ni datos del dueño en la salida.
- [ ] **Pruebas que fallan primero:**
  - solo usuarios públicos aportan cartas cuando existe alguno;
  - sin públicos, cae a la tabla `cards`;
  - nunca repite un `oracle_id`;
  - respeta `limit`.
- **Primera vista:** a la izquierda, titular y texto (los actuales, revisados) con "Crear cuenta" y "Ver
  gabinetes públicos". A la derecha, un abanico de 5 a 7 cartas reales rotadas entre −14° y 14° sobre
  `.bg-lamp`; en móvil, el abanico va arriba y más pequeño. Al cargar, el abanico se despliega una vez
  (escalonado, 600 ms; nada con movimiento reducido).
- Debajo, en tres bloques:
  1. Tres franjas de "cómo funciona" con miniaturas reales de la interfaz (registrar, faltantes, mazos) en
     vez de íconos.
  2. "Gabinetes públicos": hasta 6 tarjetas de `listPlayers`.
  3. Pie con el crédito "Datos e imágenes de cartas: Scryfall. Magic: The Gathering es de Wizards of the
     Coast."

### Tarea 14: Entrar y crear cuenta

**Files:** Modify `src/app/(auth)/layout.tsx`, `src/app/(auth)/AuthForm.tsx`; Create `src/lib/art.ts`.

**Interfaces:**
- Produce: `randomArt(): Promise<{ url: string; name: string; artist: string | null } | null>`. Es un
  `art_crop` al azar de la tabla `cards`; el artista queda en `null` porque la tabla no lo guarda, y no se
  consulta a Scryfall.
- En escritorio, dos columnas: el arte a la izquierda a todo el alto, con el nombre de la carta en pequeño
  abajo; el formulario a la derecha en una superficie. En móvil, el arte es una franja de 160 px arriba.
- Se mantienen los nombres accesibles del formulario.

### Tarea 15: Perfil público, mazo público y jugadores

**Files:** Modify `src/app/(public)/u/[handle]/page.tsx`, `src/app/(public)/u/[handle]/decks/[id]/page.tsx`,
`src/app/(public)/jugadores/page.tsx`, `src/components/StickyProfileBar.tsx`, `src/components/Avatar.tsx`.

- **Perfil:**
  - Banner ancho de 220 px (140 en móvil) con el `art_crop` del avatar desenfocado bajo un velo. El avatar xl
    se superpone al borde inferior y al lado van el nombre, @apodo y "juega Commander".
  - Bio, cifras con `.tabular` y "Contactar".
  - El mazo destacado va como portada (como en la Tarea 11), con su comandante.
  - Las pestañas, los filtros y la rejilla usan `PublicCardTile` rediseñado: misma tarjeta que la Tarea 8, sin
    controles; con "Preguntar por esta carta" si la cambia.
  - La píldora flotante se conserva.
- **Mazo público:** misma vista que el mazo propio en solo lectura (banner, curva, lista y visor), sin estado
  ni avisos privados.
- **Jugadores:** tarjetas con franja de arte (el avatar en grande, desenfocado) y el avatar encima. Debajo van
  el nombre, @apodo, los formatos como chips y "N cartas". El buscador va arriba con `IconSearch`.

---

## Fase 5: Cierre

### Tarea 16: Revisión completa

- [ ] **Datos de prueba:** sembrar un usuario de prueba con unas 40 cartas y un mazo, como en `tour.mjs` del
  scratchpad.
- [ ] **Capturas:** de cada pantalla (públicas, auth y app) a 1440 × 900 y 390 × 844, en
  `.impeccable/review/`, con el visor abierto en una carta normal, una de dos caras y una en español.
- [ ] **Corrección en lote:** revisar las capturas contra la spec y corregir todo en un lote. Máximo dos
  rondas.
- [ ] **Detector:** `/home/analista_ti/.claude/skills/impeccable/scripts/impeccable detect --json src/app src/components`.
  Corregir lo mecánico.
- [ ] **Pruebas:**
  - `npx vitest run` (todas si Docker está arriba; si no, las que no usan BD, y se dice así al cerrar);
  - `npx tsc --noEmit`, `npx eslint`, `npm run build`;
  - el E2E completo;
  - `cleanup.mjs`.
- [ ] **Revisión final:** la hace un subagente revisor nuevo sobre todo el diff, con la spec, este plan, las
  capturas y el foco de revisión de arriba. Se corrigen los hallazgos críticos e importantes con prueba
  primero.
- [ ] **DESIGN.md:** escribirlo desde lo construido (tokens, componentes, patrones), según
  `impeccable/reference/document.md`.
- [ ] **Cierre:** borrar el ledger del plan y entregar el resumen con las decisiones tomadas y los menores
  diferidos.
