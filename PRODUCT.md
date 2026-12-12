# Product

<!-- impeccable:product-schema 1 -->

> Escrito el 2026-12-12 a partir de la conversación con el dueño y del código. El dueño pidió avanzar "con tu
> criterio" sin entrevista; lo marcado *(inferido)* no fue confirmado palabra por palabra.

## Platform

web

## Users

- **El dueño y su grupo de juego**: jugadores de Magic: The Gathering, sobre todo de Commander, que llevan la
  cuenta de sus cartas físicas desde el celular o el computador mientras ordenan sobres, cajas y mazos.
- **Visitantes de un perfil público**: otros jugadores que llegan por un enlace (WhatsApp, Instagram) o por
  `/jugadores` para ver qué tiene alguien, qué juega y qué cambia o vende.

## Product Purpose

Gabinete es una colección personal de cartas de Magic: cada copia con su edición, acabado (normal, foil,
etched), estado e idioma; qué falta de cada expansión; mazos armados solo con copias que se tienen; exportación
a Excel para pedir ayuda armando mazos. Opcionalmente, un perfil público para presumir la colección y recibir
ofertas de cambio o venta. Éxito: registrar una carta en segundos y que el perfil dé ganas de mirarlo.

## Positioning

No es una base de datos de todas las cartas ni una tienda: es *tu* gabinete, con *tus* copias físicas, en
español, con el contacto directo (WhatsApp u otra red) como forma de cerrar un cambio. *(inferido)*

## Operating Context

- Datos de cartas, imágenes, precios (USD) y nombres impresos en español vienen de Scryfall.
- Las cartas pueden estar impresas en español o en inglés con nombres distintos (no son traducciones literales).
- Commander es el formato principal del dueño; también hay mazos de Standard.
- Despliegue en Vercel con Postgres de Neon.

## Capabilities and Constraints

- Next.js 16 (App Router), React 19, Tailwind 4, Drizzle, Auth.js con email y contraseña.
- Toda la interfaz en español.
- Las páginas públicas nunca muestran email, estado de la carta ni en qué mazo está una copia; los precios solo
  si el dueño los activa.
- Imágenes de cartas: se muestran tal cual las sirve Scryfall (no se recortan ni se alteran sus marcos), con
  crédito a Scryfall/Wizards en el pie.

## Brand Commitments

- Nombre: **Gabinete**.
- Mundo visual existente: tapete de juego en verde petróleo con latón para lo importante, tipografía Alegreya /
  Alegreya Sans. El dueño no pidió cambiarlo; pidió que se vea "increíble". *(inferido: se conserva y se eleva)*

## Evidence on Hand

- Arte e imágenes reales de cada carta vía Scryfall (incluido el recorte de arte `art_crop`).
- Un perfil público real (`/u/dacelei`) con unas 250 cartas.
- No hay testimonios, usuarios ni cifras de uso: no inventarlos.

## Product Principles

1. La carta es la protagonista: su arte manda, la interfaz se aparta.
2. Registrar y encontrar una copia tiene que ser rápido, también desde el celular.
3. Lo público es opt-in y discreto con los datos del dueño.
4. Español natural de jugador (nombres de cartas en su idioma impreso, términos de juego que se usan en mesa).

## Accessibility & Inclusion

Objetivos táctiles de al menos 44 px, foco visible, respeto de `prefers-reduced-motion`, contraste AA sobre el
fieltro oscuro.
