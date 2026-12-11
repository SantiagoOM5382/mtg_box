# Ver las cartas que me faltan de una expansión (diseño corto)

Fecha: 2026-12-11. Decidido con el usuario: completar por expansión; cuenta el **set principal** y una carta
se considera "tenida" si tengo **cualquier versión de esa carta dentro de la misma expansión** (normal,
arte extendido, foil, etc.).

## Qué se construye

- **`/sets`** (nav "Expansiones"): las expansiones en las que tengo cartas, con cuántas cartas distintas tengo
  de cada una. Cada una enlaza a su detalle.
- **`/sets/[code]`**: todas las cartas del set principal en orden de número. Las que tengo, normales y con
  la cantidad; las que faltan, atenuadas con "Agregar". Arriba: "Tienes X de Y" y una barra de progreso.
  Pestañas Todas / Me faltan / Tengo (`?show=missing|owned`).
- En **Mi colección**, con un filtro de expansión activo: enlace "Ver las que me faltan de <set>".
- **`/add?name=<carta>`** abre el buscador con esa carta ya elegida (lo usa "Agregar" desde una faltante).

## Cómo se define el set principal

Scryfall no trae `printed_size` en sets nuevos (Final Fantasy: null). Se usa la búsqueda
`set:<code> is:booster -is:boosterfun` (FIN da #1–#309; DSK #1–#301) y se dejan solo números de colección
puramente numéricos (descarta variantes tipo `99b`). Si `printed_size` existe, se limita a ese número.
Si la búsqueda no trae nada (sets que no vienen en sobres: mazos, Secret Lair), se usan todas las cartas
numéricas del set.

## Cómo se cruza con mi colección

Clave de carta: `oracle_id` (o el nombre si no hay). Tengo una carta del set principal si alguna de mis
entradas con `set_code = <code>` tiene ese `oracle_id`; la cantidad mostrada es la suma de todas esas
entradas (todas las versiones y acabados).

## Approaches

1. **Consultar Scryfall al abrir el detalle (elegido):** cacheado 24 h por Next; sin tablas nuevas.
2. Guardar el catálogo completo de cada set en la BD: más rápido después, pero más código y datos que
   mantener actualizados. No hace falta para una colección personal.

## Fuera de alcance

Lista de deseos, completar por versión (cada número aparte), progreso "X de Y" en el índice (requeriría
consultar el catálogo de cada set).
