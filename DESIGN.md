---
name: Gabinete
description: Una colección de Magic guardada en un gabinete sobre tapete de juego; las cartas ponen el color.
colors:
  felt: "#0f2a2e"
  felt-deep: "#0a1f22"
  felt-night: "#061416"
  surface: "#17393d"
  raised: "#1e474c"
  line: "#2e5a5e"
  ink: "#ecf2ee"
  muted: "#a3bbb4"
  brass: "#d4ae5a"
  brass-strong: "#e6c475"
  brass-ink: "#1a1405"
  danger: "#f08a7e"
  ok: "#8fd6a8"
  veil: "rgb(8 26 29 / 0.58)"
  mana-w: "#f6e7b8"
  mana-u: "#3d8ed1"
  mana-b: "#6b5f5a"
  mana-r: "#e0473f"
  mana-g: "#2f9a5c"
  mana-c: "#c4beb8"
typography:
  display:
    fontFamily: "Alegreya, Georgia, serif"
    fontSize: "3rem"
    fontWeight: 500
    lineHeight: 1.05
  heading:
    fontFamily: "Alegreya, Georgia, serif"
    fontSize: "1.375rem"
    fontWeight: 500
    lineHeight: 1.2
  body:
    fontFamily: "Alegreya Sans, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  small:
    fontFamily: "Alegreya Sans, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.4
rounded:
  control: "6px"
  panel: "12px"
  hero: "16px"
  pill: "9999px"
  card: "4.75% / 3.4%"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.brass}"
    textColor: "{colors.brass-ink}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.brass-strong}"
  button-quiet:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "44px"
  input:
    backgroundColor: "{colors.felt-deep}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "44px"
  panel:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.panel}"
    padding: "16px"
  quantity-tab:
    backgroundColor: "{colors.brass}"
    textColor: "{colors.brass-ink}"
    typography: "{typography.heading}"
---

# Gabinete

## Overview

Un gabinete de coleccionista sobre un tapete de juego. El fondo es fieltro verde petróleo con una textura de
puntos casi invisible; el latón marca lo que importa (cantidades, la acción principal, el elemento activo).
Las cartas son el único color fuerte: la interfaz se queda callada para que el arte mande.

Modos: las pantallas de la app son de **uso** (escanear, filtrar, agregar rápido); la portada es de
**persuasión** y es el único lugar con un momento de movimiento autoral (el abanico de cartas). El momento
memorable de la app es la **ficha**: tocar cualquier carta la abre en grande sobre su propio arte desenfocado.

## Colors

- **Fieltro** (`felt`, `felt-deep`, `felt-night`): fondo, campos de texto y velos sobre arte. `felt-night` es
  el fondo de los degradados que oscurecen arte detrás de texto.
- **Superficies** (`surface`, `raised`): paneles y estado activo/hover. Los paneles van a ~60 % de opacidad
  sobre el fieltro.
- **Línea** (`line`): bordes de 1 px y divisores. Los bordes punteados de 2 px marcan "aquí va algo nuevo"
  (nuevo mazo, siluetas de carta vacías).
- **Latón** (`brass`, `brass-strong`, `brass-ink`): botón primario, pestaña ×N, subrayado de navegación,
  barras de avance y de curva. No se usa como fondo de superficies grandes.
- **Estado** (`ok`, `danger`): avisos de confirmación y error, siempre con texto, nunca solo color.
- **Maná**: solo en los pips de color (se usan los SVG oficiales de Scryfall); el multicolor es una rueda
  cónica con los cinco.

## Typography

- **Alegreya** (display/heading): títulos de página (48 px, 36 en móvil), nombres de carta y mazo, cifras
  grandes. Itálica disponible para el texto de recordatorio de las reglas.
- **Alegreya Sans** (cuerpo): todo lo demás. Escala fija 12 / 14 / 16 / 18 / 22 / 28 / 36 / 48.
- Las cifras van con `.tabular` (números tabulares) para que no bailen.
- Sin etiquetas en mayúsculas sostenidas ni "eyebrows" sobre los títulos.

## Layout

- Contenedor `max-w-7xl`, `px-4`; las páginas abren con un `h1` de 48 px y una línea de contexto en `muted`.
- Rejillas de cartas: 2 / 3 / 4 / 5 / 6 columnas (base, sm, lg, xl, 2xl); expansiones hasta 8.
- Escritorio: barra superior fija de 64 px con desenfoque. Móvil (< 640 px): barra inferior de 5 destinos con
  "Agregar" como círculo de latón central; el contenido deja 112 px abajo para no quedar tapado.
- Páginas de detalle (expansión, mazo, perfil público) abren con una cabecera ancha: arte recortado o
  desenfocado bajo un degradado de `felt-night`, y el contenido encima.
- Barras laterales (mazo) y paneles fijos (agregar) nunca son más altos que la pantalla: si lo serían, hacen
  scroll propio o dejan de ser fijos.

## Elevation & Depth

La carta es un objeto físico sobre la mesa:

- `shadow-card`: sombra de contacto + ambiente (cartas en rejilla, paneles destacados).
- `shadow-card-lift`: carta levantada (hover, portada del mazo, comandante).
- `shadow-float`: lo que flota sobre la página (menús, hojas, barra de guardar, vista flotante del mazo).
- Las cartas foil llevan un brillo (`foil-sheen`) que aparece al pasar el mouse.

## Shapes

- Cartas: proporción 63:88 y esquinas `4.75% / 3.4%` (como una carta real), sin recortar el marco.
- Controles: 6 px. Paneles: 12 px. Cabeceras con arte: 16 px. Insignias y chips: píldora.
- Objetivos táctiles de 44 px mínimo.

## Components

- **CardImage**: la carta como objeto (proporción, esquinas, sombra, nombre si no hay imagen, brillo foil).
- **ViewerTrigger + CardGallery + CardViewer**: cualquier carta abre la ficha (`<dialog>` modal, URL
  `?carta=`, ←/→ y deslizar para navegar, Esc o fondo para cerrar, volteo de dos caras, texto en español o
  inglés, legalidad, precios solo si el dueño los muestra).
- **Pestaña ×N** de latón en el borde derecho de la carta: la seña del gabinete.
- **Badge** (`brass`, `muted`, `ok`, `danger`): foil, idioma, estado, "Para cambio".
- **Button / IconButton / buttonClass**: `primary` (latón), `quiet` (borde), `ghost`, `danger`; tamaños md y
  sm. IconButton siempre con nombre accesible.
- **FilterBar**: búsqueda con ícono, pips de color, chip "Para cambio"; en móvil los demás filtros van en una
  hoja inferior. La URL es la fuente de verdad.
- **DeckCover**: portada 5:3 con el arte del comandante, nombre, formato, N/meta y pips de identidad.
- **DeckStats**: curva de maná en barras de latón (texto para lectores de pantalla) y conteo por color.
- **PlayerCard**: franja con el avatar desenfocado, avatar encima, nombre, @apodo, formatos y cartas.
- **Avisos**: confirmaciones en panel `ok` con miniatura y un enlace a lo recién hecho.

## Do's and Don'ts

- **Sí**: dejar que el arte de las cartas sea el color; usar latón solo para lo importante; mostrar la carta
  completa; un solo movimiento autoral por pantalla; respetar `prefers-reduced-motion`.
- **Sí**: en lo público, armar los datos en el servidor sin estado, mazos ni precios ocultos.
- **No**: tarjetas iguales con íconos como decoración, anillos de progreso, etiquetas en mayúsculas, gradientes
  de colores ajenos al tapete.
- **No**: imágenes ocultas con carga diferida (no cargan nunca); monta la vista solo cuando se va a mostrar.
