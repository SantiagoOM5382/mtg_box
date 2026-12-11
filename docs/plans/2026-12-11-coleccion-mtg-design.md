# Colección de Magic: diseño

Fecha: 2026-12-11. Estado: aprobado por el usuario ("la idea está perfecta, prosigamos").

## Intención

Una app personal para llevar el inventario de cartas de Magic: The Gathering (el "gabinete"):
cuántas copias tengo de cada carta, de qué versión (expansión, número, foil), y poder
filtrarlas por color, expansión, rareza, etc. Cada persona entra con su usuario y ve solo
su colección. Se despliega en Vercel.

## Objetivos

- Registro e inicio de sesión con email y contraseña.
- Agregar cartas buscando por nombre, eligiendo la impresión exacta (expansión + número),
  el acabado (normal, foil, etched), el estado y la cantidad. Cargar rápido: después de agregar
  se queda en la misma pantalla listo para la siguiente carta.
- Ver la colección con filtros: nombre, colores, expansión, rareza, tipo. Orden por nombre,
  expansión, cantidad o precio.
- Sumar/restar copias y borrar desde la colección.
- Resumen: total de cartas, cartas distintas y valor estimado en USD (precio de Scryfall).

## No objetivos (por ahora)

- Mazos, listas de deseos, intercambios, colecciones públicas o compartidas.
- Importar/exportar CSV (siguiente iteración).
- Login con Google u otros proveedores.
- Historial de precios.

## Anti-objetivos

- Que un usuario vea o modifique cartas de otro.
- Tener que escribir a mano los datos de una carta (nombre, colores, set): todo sale de Scryfall.
- Que agregar una carta duplicada cree dos filas: debe sumar a la existente.

## Restricciones

- Next.js (App Router) en Vercel. Postgres: Docker en local, Neon en Vercel.
- Datos de cartas: API pública de Scryfall (https://api.scryfall.com). Exige `User-Agent`
  y `Accept` en cada request y pide máximo ~10 requests/segundo.
- UI en español.
- Sin commits automáticos: el usuario commitea.

## Enfoques considerados

1. **Auth.js + Postgres (Drizzle)** — elegido por el usuario. Login propio con email y
   contraseña, sin cuentas externas para empezar; en Vercel solo hace falta Neon.
2. Supabase (auth + BD): menos código de auth, pero requiere crear el proyecto y llaves antes.
3. Clerk + Neon: pantallas de login listas y Google, pero otra cuenta externa más.

## Diseño

**Stack (decisión de Claude):** Next.js 16 + TypeScript + Tailwind 4, Auth.js v5
(Credentials, sesión JWT, contraseñas con bcryptjs), Drizzle ORM con el driver `postgres`,
Zod para validar, Vitest para pruebas, Playwright (playwright-core) para el flujo completo.

**Datos:**

- `users`: id (uuid), email (único, guardado en minúsculas), password_hash, name, created_at.
- `cards`: caché local de cada impresión de Scryfall que algún usuario agregó. Clave:
  `scryfall_id`. Guarda lo necesario para filtrar sin llamar a Scryfall: nombre, oracle_id,
  set_code, set_name, collector_number, rarity, colors (text[]), color_identity (text[]),
  type_line, mana_value, finishes (text[]), image_small, image_normal, price_usd, price_usd_foil, released_at.
  Se refresca (upsert) cada vez que se agrega una copia.
- `collection_entries`: id, user_id, card_id → cards, finish (`nonfoil` | `foil` | `etched`),
  condition (`NM` | `LP` | `MP` | `HP` | `DMG`), language (por defecto `en`), quantity (> 0),
  updated_at. Único por (user_id, card_id, finish, condition, language): agregar la misma
  combinación suma cantidad.

**Pantallas:**

- `/login`, `/register`.
- `/collection` (inicio tras login): resumen arriba, barra de filtros, grilla de cartas
  (imagen, nombre, set, acabado, cantidad con − / +). Filtros en la URL (`?q=&colors=&set=…`)
  para poder recargar o guardar la vista.
- `/add`: buscador con autocompletar (Scryfall `/cards/autocomplete`), al elegir un nombre
  muestra todas sus impresiones (`/cards/search?unique=prints`), se elige una, acabado,
  estado, cantidad y "Agregar". Se queda en la pantalla con el foco en el buscador.

**Semántica del filtro de color:** chips W U B R G C M. W/U/B/R/G: la carta contiene
todos los colores marcados. C: incolora (colors vacío). M: multicolor (2+ colores).

## Lo que queda al constructor

Diseño visual (respetando que no hay design system previo: dirección propia coherente con
Magic), detalles de layout responsive, mensajes de error.
