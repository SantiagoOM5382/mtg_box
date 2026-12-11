# Mazos y exportar a Excel (diseño)

Fecha: 2026-12-11. Decidido con el usuario:

- Los mazos usan **copias físicas**: solo se pueden poner cartas de la colección y nunca más copias de las
  que se tienen (sumando todos los mazos).
- Formatos: **Commander** y **Standard** (cualquier mazo es de uno de los dos).
- Excel: **sin imágenes** (cambio del usuario: la fórmula IMAGEN salía "#¡BLOQUEADO!" en su Excel y la
  idea es pasarle el archivo a Claude para armar mazos). Solo texto y números.

## Datos

- `decks`: id, user_id, name, format (`commander` | `standard`), created_at.
- `deck_cards`: deck_id, entry_id (→ `collection_entries`, la copia exacta: edición, acabado, estado,
  idioma), zone (`main` | `side` | `commander`), quantity > 0. Único por (deck_id, entry_id, zone).
- `cards`: nuevas columnas `oracle_text` y `legalities` (jsonb, de Scryfall). Las cartas que ya estaban se
  completan solas con `/cards/collection` de Scryfall (lotes de 75) cuando hace falta (exportar, mazos).

## Reglas

- **Copias:** la suma de `deck_cards.quantity` de una entrada (todos los mazos y zonas) ≤ su cantidad.
  Al restar en Mi colección no se puede bajar de lo que está en mazos ("2 copias están en mazos").
  "Quitar" una entrada que está en mazos la saca también de esos mazos (la confirmación lo dice).
- **Avisos (no bloquean):**
  - Commander: 1 o 2 comandantes; 100 cartas contando comandantes; una sola copia de cada carta salvo
    tierras básicas; colores dentro de la identidad del comandante; el comandante debe ser criatura
    legendaria; cartas no legales en Commander.
  - Standard: mínimo 60 en el principal; máximo 15 en el banquillo; máximo 4 copias de una carta
    (principal + banquillo) salvo tierras básicas; cartas no legales en Standard.
  - "Una carta" = mismo `oracle_id` (distintas ediciones cuentan como la misma).

## Pantallas

- **`/decks`** (nav "Mazos"): lista con nombre, formato, comandante y conteo (p. ej. 87/100), y formulario
  para crear (nombre + formato).
- **`/decks/[id]`**: renombrar / borrar; avisos; zonas (Comandante, Principal y, en Standard, Banquillo)
  agrupadas por tipo con − / + / quitar; buscador sobre **mi colección** que muestra cuántas copias libres
  hay de cada entrada y permite agregar a una zona.
- **Mi colección**: cada ficha muestra en qué mazos está ("Mazo 1: 2") y cuántas copias libres quedan.
- **Exportar a Excel** (botón en Mi colección → `/api/export`): hoja "Colección" sin imágenes con Nombre, Nombre impreso, Texto, Tipo, Valor de maná, Colores, Identidad de color, Expansión, Número, Rareza, Acabado, Estado, Idioma,
  Cantidad, Libres, Mazos ("Mazo 1 (2), Mazo 2 (1)"), Legal en Commander, Legal en Standard, Precio unitario USD, Total USD, Scryfall ID.
  Hoja "Mazos": una fila por carta de cada mazo (mazo, formato, zona, cantidad, carta, expansión…).

## Approaches

1. **Mazos sobre `collection_entries` (elegido):** cada carta del mazo apunta a una copia concreta, así el
   Excel sabe en qué mazo está cada edición/acabado y el control de copias es exacto.
2. Mazos por nombre de carta (sin edición): más simple de armar, pero no dice qué copia física está en
   qué mazo ni permite controlar copias por edición. Descartado por el requisito de copias físicas.

Excel con `exceljs` (genera .xlsx en el servidor con fórmulas).
