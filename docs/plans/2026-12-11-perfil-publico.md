# Perfil público del gabinete (diseño)

Fecha: 2026-12-11. Decidido con el usuario en la conversación; lo marcado *(propuesta)* lo propuse yo y el
usuario lo aceptó en bloque ("acertaste a todo").

## Para qué

Presumir la colección: que otras personas, sin cuenta, encuentren mi perfil, vean que juego Commander (y con
qué comandante), recorran mis cartas y me contacten para comprar o cambiar alguna.

**Éxito:** comparto `…/u/mi-apodo` por WhatsApp o Instagram; quien lo abre ve mi comandante, mi colección y
mis cartas para cambio, y con un toque me escribe por el canal que yo elegí.

**Anti-objetivos (sería un fracaso aunque funcione):**
- Que el gabinete de alguien quede público sin que lo haya activado.
- Que se filtre el email, el estado de cada copia, las copias libres o los precios (si el dueño no quiere).
- Que me escriban por cartas que no suelto.

**No es parte de esto:** mensajes dentro de la app, formulario de contacto por correo, seguir o dar "me
gusta", comentarios, privacidad por mazo, marcar solo algunas copias de una entrada para cambio.

## Decisiones del usuario

1. **Cada persona decide** si su gabinete es público (apagado por defecto).
2. **Contacto = una URL que pone el dueño** (Instagram, Facebook, WhatsApp u otra). Si es de WhatsApp, el
   botón de cada carta abre el chat con el mensaje escrito.
3. **Cartas para cambio o venta:** el dueño las marca; en el perfil salen destacadas, con filtro, y el botón
   "Preguntar por esta carta" aparece **solo** en esas.
4. **Mazo destacado:** el dueño elige uno de sus mazos del Gabinete; va arriba en el perfil (en Commander,
   con la imagen del comandante: "Juega Commander con …").
5. Formatos que juega (Commander, Standard) visibles en el perfil.

## Approaches

1. **Rutas públicas dentro de la misma app (elegido):** `/u/[apodo]` y `/jugadores` fuera del `proxy`,
   reusando las consultas de colección, filtros y mazos en modo solo lectura.
2. Sitio público aparte: duplica BD, diseño y despliegue sin ganar nada. Descartado.
3. "Publicar" una foto fija del gabinete: queda desactualizada al agregar cartas. Descartado.

## Datos

- `users` (columnas nuevas):
  - `handle` text único, nullable. Se guarda en minúsculas; regla `^[a-z0-9_]{3,20}$`; palabras reservadas
    no permitidas *(propuesta: admin, api, login, register, u, jugadores, perfil, decks, sets, add,
    collection)*. Al cambiarlo, el enlace viejo deja de funcionar (sin redirección).
  - `is_public` boolean default false.
  - `formats` text[] default `{}` (valores de `DECK_FORMATS`).
  - `contact_url` text nullable: solo `https://` (se rechaza `http:`, `javascript:` y demás), máx. 300.
  - `bio` text nullable, máx. 160 caracteres, texto plano.
  - `show_prices` boolean default false *(propuesta)*.
  - `featured_deck_id` uuid nullable → `decks.id` `on delete set null`; debe ser un mazo del mismo usuario.
- `collection_entries.for_trade` boolean default false (marca la entrada completa: todas sus copias).
- Todo con `drizzle-kit push`: columnas nullables o con default, sin tocar datos existentes.

## Pantallas

### Privadas
- **`/perfil`** (nav "Mi perfil"): apodo, interruptor "Hacer público mi gabinete", formatos, URL de contacto,
  frase, mostrar precios, mazo destacado (select de mis mazos). Muestra el enlace público con botón
  "Copiar enlace" cuando está público. No se puede activar "público" sin apodo.
- **Mi colección:** en cada ficha, un interruptor "La cambio / la vendo"; filtro "Para cambio" en la barra
  de filtros. El Excel suma la columna "Para cambio o venta" (Sí / vacío).

### Públicas (sin sesión; header con "Entrar" / "Crear cuenta", o con el menú normal si hay sesión)
- **`/u/[apodo]`:**
  - Cabecera: nombre (o apodo), formatos ("Juega Commander"), frase, botón "Contactar" (si hay URL),
    resumen (cartas, distintas, mazos; valor solo si `show_prices`).
  - Mazo destacado: en Commander, imagen del comandante + nombre del mazo + conteo; enlace a su lista.
  - Pestañas: **Colección** (con los mismos filtros: nombre, color, expansión, rareza, tipo, orden; más
    "Solo para cambio"), **Para cambio** (atajo del filtro), **Mazos**. *(Mi decisión)* El orden "por
    precio" solo aparece si `show_prices`; si no, se ignora aunque venga en la URL.
  - *(Mi decisión)* Como el estado de la copia no se publica, las entradas que solo difieren en estado se
    **juntan** en una ficha (agrupando por carta, acabado e idioma; se suman las cantidades). La ficha lleva
    el sello "Para cambio" si alguna de sus entradas está marcada, y dice cuántas copias están para cambio
    ("2 para cambio" de 3).
  - Ficha pública: imagen, nombre (impreso), edición, acabado, idioma, cantidad, precio solo si
    `show_prices`, sello "Para cambio" y botón "Preguntar por esta carta" solo en las marcadas.
- **`/u/[apodo]/decks/[id]`:** lista del mazo en solo lectura, agrupada como en `/decks/[id]`, sin avisos
  de reglas, sin controles.
- **`/jugadores`:** gabinetes públicos (nombre, apodo, formatos, imagen del comandante destacado, nº de
  cartas), los actualizados más recientemente primero *(mi decisión: "actualizado" = el `updated_at` más
  reciente de sus entradas de colección; sin cartas, la fecha de creación de la cuenta; no se agrega
  columna)*, con buscador por nombre o apodo, paginado de a 24.
- **`/`** sin sesión *(propuesta)*: deja de mandar directo a `/login`; muestra entrar / crear cuenta y un
  enlace a `/jugadores`.

### Reglas de visibilidad (todas las públicas)
- Si el apodo no existe o el perfil no es público → 404 (mismo resultado en ambos casos).
- Nunca se muestran: email, estado de las copias, copias libres, en qué mazo está cada copia, avisos de
  reglas de los mazos.
- Precios (unitario y valor total) solo con `show_prices`.
- Los mazos se ven todos cuando el perfil es público.

## Contacto

- "Contactar" abre `contact_url` en pestaña nueva (`rel="noopener noreferrer nofollow"`).
- "Preguntar por esta carta": si la URL es de WhatsApp (`wa.me/…` o `api.whatsapp.com/send…`), se agrega
  `text=` con: `Hola, vi tu {nombre} ({SET} #{número}) en Gabinete. ¿La cambias o la vendes?`. Con otro
  tipo de URL se abre la URL y se muestra ese mismo mensaje con botón "Copiar mensaje".
- Sin URL de contacto: no hay botones de contacto (el perfil sigue visible).

## Vista previa al compartir

`generateMetadata` en `/u/[apodo]`: título "Gabinete de {nombre}", descripción con formatos y nº de cartas,
`og:image` = imagen del comandante del mazo destacado *(mi decisión: si no hay, la carta agregada más
recientemente, nunca "la más valiosa", para no revelar valor con precios ocultos)*. Perfil no
público: metadatos genéricos (no filtra el nombre).

## Lo que queda al constructor

Componentes y estilos (mismo sistema "gabinete": tapete verde, latón, Alegreya); estructura de las consultas
públicas (una capa `src/lib/public.ts` que nunca devuelva columnas privadas); paginación de la colección
pública si es grande; textos exactos fuera de los fijados aquí.

## Pruebas mínimas

- Unidad: validación de apodo (formato, reservados, único sin importar mayúsculas), de `contact_url`
  (solo https), armado del enlace de WhatsApp con el texto.
- BD: perfil privado → no se encuentra; consultas públicas no devuelven email, estado ni precios cuando
  `show_prices` es falso; `featured_deck_id` de otro usuario se rechaza; borrar el mazo destacado lo deja
  en null.
- E2E: activar perfil, marcar carta para cambio, verla sin sesión, botón de WhatsApp con texto, 404 al
  desactivar, aparece y desaparece en `/jugadores`.
