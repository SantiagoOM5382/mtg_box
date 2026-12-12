# Rediseño de Gabinete y ficha de carta

Fecha: 2026-12-12 · Estado: propuesta para aprobar

## Por qué

El dueño quiere que la app "se vea increíble" y poder abrir cualquier carta en grande (arte, texto, datos). Hoy
la app funciona y es coherente (fieltro verde petróleo, latón, Alegreya), pero se ve plana: la portada es un
titular sobre un fondo vacío, las rejillas son cartas con controles sueltos debajo, los mazos y expansiones son
listas de texto, y en el celular el menú ocupa dos renglones. El dueño delegó la dirección visual ("con tu
criterio").

## Objetivos

1. **Ficha de carta**: clic en cualquier carta, en cualquier pantalla, la abre en grande con todos sus datos.
2. Que cada pantalla luzca el arte de las cartas en vez de esconderlo, sin perder rapidez para registrar.
3. Celular de primera: navegación inferior, filtros en un panel, objetivos táctiles de 44 px.

**No objetivos:** cambiar el modelo de datos, agregar funciones nuevas fuera de la ficha, tema claro, alterar
las imágenes de Scryfall (no se recortan marcos ni se les pone texto encima).

**Anti-objetivos (sería un fracaso aunque funcione):** que la interfaz compita con el arte; animaciones en todo;
que registrar una carta tome más clics que hoy; que las páginas públicas filtren datos privados.

## Enfoques considerados

| Enfoque | Qué implica | Veredicto |
|---|---|---|
| **A. Elevar el mundo actual** (elegido) | Se queda el tapete y el latón (ya es identidad, viene de la mesa de juego); se rehace cada pantalla alrededor del arte, con un sistema de componentes común y la ficha como momento firma. | Elegido: conserva lo que el dueño ya reconoce y pone el esfuerzo donde se nota. |
| B. Identidad nueva desde cero | Nueva paleta, tipografía y composición. | Descartado: el dueño no se quejó de la identidad sino de lo plano; tiraría lo que ya funciona. |
| C. Solo ficha y retoques | La ficha y pulir espacios. | Descartado: no alcanza el "increíble" pedido. |

## Dirección visual: "Vitrina sobre el tapete"

Las cartas reposan sobre el fieltro como en una vitrina de tienda de juegos: el fieltro es el fondo, el latón es
el marco y la luz, y el arte de las cartas pone todo el color. La interfaz es oscura y callada para que el arte
mande.

- **Color**: se conservan los tokens de `src/app/globals.css`. Se agregan: sombra de carta (dos capas, cálida),
  un "haz de luz" radial muy tenue en latón para cabeceras, y un velo para fondos de arte (art_crop desenfocado y
  oscurecido al 70 %). Los colores de maná solo en símbolos e identidad de color.
- **Tipografía**: Alegreya (títulos, nombres de carta) y Alegreya Sans (interfaz), con una escala fija:
  12 / 14 / 16 / 18 / 22 / 28 / 36 / 48. Cifras tabulares en contadores y precios.
- **Símbolos de maná reales**: costes y textos de reglas con los SVG oficiales de símbolos que sirve Scryfall
  (`{2}{U}{U}` se ve como en la carta).
- **Carta como objeto**: esquinas redondeadas a la proporción real (63 × 88), sombra, leve elevación al pasar el
  mouse, y brillo de foil animado solo en copias foil (desactivado con `prefers-reduced-motion`).
- **Iconografía**: los íconos SVG de expansión de Scryfall y un set pequeño de íconos de línea; sin emojis.

## La ficha de carta (momento firma)

Se abre desde: Mi colección, perfil público (colección, para cambio, mazos), mazo propio y público, página de
expansión y la lista de Agregar.

**Escritorio**: diálogo a pantalla casi completa. Fondo: el arte de la carta ampliado, desenfocado y oscurecido.
Izquierda: la carta grande (imagen `large` de Scryfall) con una inclinación 3D sutil que sigue al mouse; si es
foil, con brillo. Derecha, en este orden:

1. Nombre impreso (si la copia es en español, el nombre en español y debajo el inglés) y coste de maná con
   símbolos.
2. Línea de tipo, texto de reglas con símbolos (en español si la copia es en español y Scryfall tiene el texto
   impreso, con un enlace "Ver en inglés"), texto de ambientación en cursiva, fuerza/resistencia o lealtad.
3. Expansión con su ícono, número, rareza e ilustrador.
4. Legalidad: Commander, Standard, Pioneer, Modern, Legacy, Vintage, Pauper (chips: legal / no legal /
   prohibida / restringida).
5. Precios normal y foil (en páginas públicas solo si el dueño los muestra).
6. **Tus copias** (solo el dueño): cada copia con acabado, idioma, estado y cantidad; en qué mazo está; el
   interruptor "La cambio / la vendo". En el perfil público, en su lugar: cuántas tiene, si la cambia y el botón
   "Preguntar por esta carta".
7. Enlace "Ver en Scryfall".

**Navegación**: flechas anterior/siguiente y teclas ← → recorren la rejilla de donde se abrió; Esc cierra; el
foco queda atrapado en el diálogo y vuelve a la carta al cerrar. La URL cambia a `?carta=<id>`: se puede
compartir y el botón Atrás del navegador la cierra. Cartas de dos caras: botón "Voltear" que gira la carta.

**Celular**: hoja a pantalla completa; la carta arriba ocupando el ancho, los datos debajo con scroll; cerrar
arriba a la derecha; deslizar a los lados cambia de carta.

**Animación firma**: al abrir, la carta "se levanta" desde su lugar en la rejilla hasta el centro (View
Transitions de elemento compartido, con fundido simple como respaldo y nada con movimiento reducido). Es la
única animación orquestada de la app.

**Datos**: una ruta nueva y pública `GET /api/cards/[scryfallId]?lang=xx` que pide a Scryfall la carta (coste,
caras, texto, ambientación, ilustrador, F/R, lealtad, legalidades, imágenes `large`) y, si `lang` no es inglés,
el texto impreso de esa edición. Cacheada un día como el resto de llamadas. Valida el UUID; no expone nada del
usuario. Lo privado (tus copias) ya está en la página que abre la ficha y se pasa como dato.

## Pantallas

| Pantalla | Cambio principal |
|---|---|
| Navegación | Escritorio: barra superior con el avatar como menú (el email deja de verse suelto). Celular: barra inferior fija con Colección, Expansiones, **Agregar** (botón central de latón), Mazos y Perfil. |
| Portada `/` | Abanico de cartas reales sobre el tapete con luz de latón (de colecciones públicas; si no hay, de las cartas guardadas), titular, acciones, y una franja de gabinetes públicos con su arte. |
| Entrar / Crear cuenta | Dos columnas: arte de una carta a la izquierda (cambia en cada visita), formulario a la derecha; en celular el arte queda como franja superior. |
| Mi colección | Cabecera con las cifras en una sola línea; barra de herramientas con búsqueda, pips de color y botón "Filtros" (panel lateral en celular); tarjetas con la carta clicable, nombre, edición, insignias (foil, idioma, para cambio) y un control de cantidad compacto; acciones secundarias dentro de la ficha. |
| Agregar cartas | Buscador grande; al elegir, vista previa grande de la edición seleccionada y selector de ediciones como rejilla visual con íconos de expansión; confirmación con enlace a la carta. |
| Expansiones | Tarjetas con ícono grande y barra de avance (tienes X de Y); orden por avance. |
| Una expansión | Cabecera con anillo de avance; las que tienes a color, las que faltan atenuadas con "Agregar". |
| Mazos | Portadas con el arte del comandante (o de la primera carta), formato, conteo y pips de identidad de color. |
| Un mazo | Banner con el arte del comandante; panel con curva de maná, colores y tipos; lista con miniaturas, vista ampliada al pasar el mouse en escritorio y ficha al hacer clic. |
| Mi perfil | Formulario por secciones con barra de guardar fija y vista previa de cómo se ve la cabecera pública. |
| Perfil público | Banner ancho con el arte del avatar desenfocado, avatar superpuesto, cifras, mazo destacado como portada; rejilla con la misma tarjeta (variante pública) y la ficha. La píldora flotante se conserva. |
| Jugadores | Tarjetas con franja de arte, avatar, formatos y número de cartas. |
| Estados | Vacíos, cargando (esqueletos con la proporción de carta) y errores diseñados en cada pantalla. |

## Restricciones

- Todo en español; tokens y componentes existentes (`src/components/ui.tsx`) se amplían, no se reemplazan.
- Nada nuevo en las páginas públicas que revele email, estado, copias en mazos o precios ocultos.
- Imágenes con `next/image` o `<img>` con tamaño reservado (sin saltos de diseño); `large` solo en la ficha.
- Accesibilidad: diálogo con `role="dialog"`, `aria-modal`, nombre accesible, foco gestionado; contraste AA;
  44 px táctiles; movimiento reducido respetado.
- Las pruebas E2E existentes (64 pasos) deben seguir pasando, ajustando selectores solo cuando el texto visible
  cambie a propósito.

## Orden de trabajo

1. **Base**: tokens nuevos, componentes `CardImage`, `ManaCost`/símbolos, navegación (superior e inferior).
2. **Ficha**: ruta de datos, diálogo, navegación entre cartas, URL, animación.
3. **Pantallas de uso**: colección, agregar, expansiones, mazos, mi perfil.
4. **Pantallas públicas**: portada, entrar/crear cuenta, jugadores, perfil público, mazo público.
5. **Cierre**: capturas en escritorio (1440) y celular (390) de todas las pantallas, detector de impeccable,
   revisión final por un revisor nuevo, E2E completo.

## Lo que queda al criterio de quien construye

Tamaños exactos, curvas de animación, el set de íconos de línea, el número de cartas del abanico de la portada y
el detalle de cada estado vacío, siempre dentro de la dirección de arriba.
