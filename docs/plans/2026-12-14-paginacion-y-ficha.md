# Paginación, volver arriba e idioma en la ficha (diseño corto)

Fecha: 2026-12-14. Aprobado por el dueño ("prosigue").

## Por qué

La app desplegada se siente pegada al filtrar: cada consulta trae y pinta la colección entera (~226 entradas
hoy, y crece), y el perfil público pesa 2,5 MB. Además el dueño quiere volver arriba rápido en listas largas y
poder leer una carta abierta en otro idioma "por si no la entiende".

## Decidido

**1. Paginación numerada** (se descartó "Cargar más": vuelve a pesar lo mismo tras varios clics y la URL no
recuerda dónde ibas).

- En Mi colección, en el perfil público (pestañas Colección y Para cambio) y en `/jugadores`.
- 60 por página (llena filas de 2, 3, 4, 5 y 6 columnas). `?page=N` en la URL; la página 1 no lleva parámetro.
- La consulta trae solo la página y el total (`count(*) over()`); "N entradas" sigue siendo el total.
- Cambiar filtro, orden o búsqueda vuelve a la página 1. Una página fuera de rango muestra la última.
- El visor recorre la página actual. `?carta=` de otra página abre la página sin visor, sin error.
- El conteo "Para cambio (N)" deja de traer todas las cartas: pasa a un `count`.
- `/jugadores`: hoy "Ver más" lleva a la página 2 y oculta la 1; pasa al mismo paginador.
- Fuera: `/sets/[código]` (datos de Scryfall, ya tiene pantalla de carga).

**2. Botón "Volver arriba"** en todas las páginas. Aparece tras ~1,5 pantallas de scroll, abajo a la derecha;
en móvil por encima de la barra inferior. Con `prefers-reduced-motion` salta sin animar.

**3. Idioma del texto en la ficha** (opción A, buscar en otras ediciones).

- Un selector "Texto en" con los idiomas que la app guarda reemplaza "Ver en inglés / Ver en español".
- Para un idioma: primero la misma edición en ese idioma; si no existe, otra edición de la misma carta en ese
  idioma (búsqueda `oracleid:… lang:…` en Scryfall) con la nota "Texto de la edición X"; si ninguna, la ficha lo
  dice y muestra el inglés.
- La imagen y los datos de la ficha (expansión, precio, legalidad) siguen siendo los de la copia.
- El último idioma elegido se recuerda en el navegador (`localStorage`) y se usa al abrir la siguiente carta.

## Restricciones

Sin commits. Español en todo el texto visible. Tokens y componentes existentes. Objetivos táctiles ≥ 44 px,
foco visible, AA. Nada privado en páginas públicas. Next 16: `searchParams` es `Promise`.

## Queda al implementador

Forma exacta del paginador y del botón dentro del sistema visual de DESIGN.md.
