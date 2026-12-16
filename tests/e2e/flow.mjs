// Flujo completo con playwright-core (sin dependencia en el proyecto).
// Uso: BASE_URL=http://localhost:3100 SHOTS=/ruta/capturas node tests/e2e/flow.mjs
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { mkdirSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require(
  process.env.PLAYWRIGHT_CORE ??
    `${homedir()}/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core`,
);

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS ?? "/tmp/mtg-shots";
mkdirSync(SHOTS, { recursive: true });

const browser = await chromium.launch({
  executablePath: `${homedir()}/.cache/ms-playwright/chromium-1228/chrome-linux64/chrome`,
});

// Espera a que carguen las imágenes visibles antes de una captura.
async function settle(page) {
  await page.waitForFunction(() =>
    [...document.images]
      .filter((i) => i.getBoundingClientRect().top < window.innerHeight)
      .every((i) => i.complete && i.naturalWidth > 0),
  );
  await page.waitForTimeout(300);
}

function check(cond, msg) {
  if (!cond) throw new Error(`FALLÓ: ${msg}`);
  console.log(`ok - ${msg}`);
}

async function register(page, email) {
  await page.goto(`${BASE}/register`);
  await page.getByLabel("Nombre (opcional)").fill("Probador");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Contraseña").fill("secreto123");
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await page.waitForURL("**/collection");
}

async function addCard(page, name, qty) {
  await page.goto(`${BASE}/add`);
  const search = page.getByRole("combobox");
  await search.fill(name.slice(0, 9));
  await page.getByRole("option", { name, exact: true }).click();
  // Elige la primera edición que tenga acabado normal
  const firstPrint = page.getByRole("region", { name: "Ediciones" }).getByRole("button").first();
  await firstPrint.click();
  const form = page.getByRole("form", { name: "Agregar a la colección" });
  // Escribe la cantidad como lo haría una persona: borrar y teclear.
  const qtyInput = form.getByRole("spinbutton");
  await qtyInput.click();
  await page.keyboard.press("Control+A");
  await page.keyboard.press("Backspace");
  await page.keyboard.type(String(qty));
  check((await qtyInput.inputValue()) === String(qty), `la cantidad tecleada queda en ${qty}`);
  await form.getByRole("button", { name: /^Agregar/ }).click();
  await page.getByText(/Agregaste/).waitFor();
}

try {
  const stamp = Date.now();
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();

  // Sin sesión: manda a login
  await page.goto(`${BASE}/collection`);
  await page.waitForURL("**/login**");
  check(true, "sin sesión redirige a /login");

  // Registro con contraseña corta muestra error
  await page.goto(`${BASE}/register`);
  await page.getByLabel("Email").fill(`corto${stamp}@test.com`);
  await page.getByLabel("Contraseña").fill("123");
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await page.getByText("al menos 8 caracteres").waitFor();
  check(true, "contraseña corta muestra error");

  const emailA = `a${stamp}@test.com`;
  await register(page, emailA);
  await page.getByRole("heading", { name: "Tu gabinete está vacío" }).waitFor();
  check(true, "usuario nuevo ve el gabinete vacío");
  await page.screenshot({ path: `${SHOTS}/1-vacio.png` });
  await page.getByRole("button", { name: "Cuenta" }).click();
  await page.locator("#menu-cuenta").getByRole("link", { name: "Mi perfil" }).click();
  await page.waitForURL("**/perfil");
  await page.waitForTimeout(300);
  check((await page.locator("#menu-cuenta:popover-open").count()) === 0, "el menú de cuenta se cierra al navegar");

  await addCard(page, "Lightning Bolt", 2);
  await settle(page);
  await page.screenshot({ path: `${SHOTS}/2-agregar.png`, fullPage: true });
  const msg = await page.getByText(/Agregaste/).textContent();
  check(/Ahora tienes\s*2/.test(msg), `aviso tras agregar: "${msg}"`);
  check(
    (await page.getByRole("combobox").evaluate((el) => el === document.activeElement)),
    "el foco vuelve al buscador",
  );

  await addCard(page, "Lightning Bolt", 1);
  check(/Ahora tienes\s*3/.test(await page.getByText(/Agregaste/).textContent()), "misma edición suma 3");
  await page.getByRole("link", { name: "Ver en mi colección" }).click();
  await page.getByRole("dialog", { name: /Lightning Bolt/ }).waitFor();
  check(page.url().includes("carta="), "el aviso abre la carta agregada en la colección");
  await page.keyboard.press("Escape");

  await addCard(page, "Counterspell", 1);

  await page.goto(`${BASE}/collection`);
  const tiles = page.locator("main ul[aria-label='Cartas'] > li");
  check((await tiles.count()) === 2, "colección muestra 2 entradas");
  await page.getByText("×3").waitFor();
  check(true, "Lightning Bolt aparece con ×3");
  await settle(page);
  await page.screenshot({ path: `${SHOTS}/3-coleccion.png`, fullPage: true });

  // Ficha de carta: se abre en grande, vive en la URL, ← → cambian de carta y Atrás la cierra
  await page.getByRole("button", { name: "Ver Lightning Bolt en grande" }).click();
  const ficha = page.getByRole("dialog", { name: /Lightning Bolt/ });
  await ficha.waitFor();
  check(page.url().includes("carta="), "la ficha abre con la carta en la URL");
  await ficha.getByRole("img", { name: "maná rojo" }).first().waitFor();
  const cmdChip = ficha.getByRole("listitem").filter({ hasText: "Commander" });
  check((await cmdChip.textContent()).includes("Legal"), "la ficha muestra coste de maná y legalidad");
  await settle(page);
  await page.screenshot({ path: `${SHOTS}/3b-ficha.png` });
  // Marcar en la ficha y pasar a otra carta: el interruptor debe mostrar el estado de la nueva carta.
  await ficha.getByRole("button", { name: "La cambio / la vendo" }).click();
  await ficha.getByRole("button", { name: "La cambio / la vendo", pressed: true }).waitFor();
  await page.keyboard.press("ArrowLeft");
  await page.getByRole("dialog", { name: /Counterspell/ }).waitFor();
  check(true, "← pasa a la carta anterior");
  check(
    (await page.getByRole("dialog").getByRole("button", { name: "La cambio / la vendo" }).getAttribute("aria-pressed")) === "false",
    "al cambiar de carta, 'La cambio' muestra el estado de la nueva carta",
  );
  await page.keyboard.press("ArrowRight");
  await page.getByRole("dialog", { name: /Lightning Bolt/ }).waitFor();
  await page.getByRole("dialog").getByRole("button", { name: "La cambio / la vendo", pressed: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "La cambio / la vendo", pressed: false }).waitFor();
  await page.keyboard.press("ArrowLeft");
  await page.getByRole("dialog", { name: /Counterspell/ }).waitFor();
  await page.goBack();
  await page.getByRole("dialog").waitFor({ state: "detached" });
  check(!page.url().includes("carta="), "Atrás cierra la ficha");
  await page.goto(`${BASE}/collection?carta=no-existe`);
  await page.locator("main ul[aria-label='Cartas'] > li").first().waitFor();
  check((await page.getByRole("dialog").count()) === 0, "una carta que no está en la URL no abre nada");
  // Si el navegador cierra la ficha por su cuenta (sin pasar por Esc), la URL y la ficha deben quedar en orden.
  await page.goto(`${BASE}/collection`);
  await page.getByRole("button", { name: "Ver Lightning Bolt en grande" }).click();
  await page.waitForURL(/carta=/);
  await page.getByRole("dialog", { name: /Lightning Bolt/ }).waitFor();
  await page.evaluate(() => document.querySelector("dialog[aria-labelledby=ficha-nombre]")?.close());
  await page.waitForFunction(() => !location.search.includes("carta="));
  check(true, "si el navegador cierra la ficha, se quita ?carta= de la URL");
  await page.getByRole("button", { name: "Ver Lightning Bolt en grande" }).click();
  await page.getByRole("dialog", { name: /Lightning Bolt/ }).waitFor();
  check(true, "y la misma carta se puede volver a abrir");
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "detached" });

  // Idioma del texto en la ficha: la copia está en inglés, pero se puede leer en español y la elección se recuerda.
  await page.getByRole("button", { name: "Ver Lightning Bolt en grande" }).click();
  const fichaIdioma = page.getByRole("dialog", { name: /Lightning Bolt/ });
  await fichaIdioma.waitFor();
  await fichaIdioma.getByLabel("Texto en").selectOption("es");
  await fichaIdioma.getByText(/Relámpago hace 3 puntos de daño/).waitFor();
  check(true, "la ficha muestra el texto en español aunque la copia esté en inglés");
  await page.keyboard.press("ArrowLeft");
  const fichaCs = page.getByRole("dialog", { name: /Counterspell/ });
  await fichaCs.waitFor();
  check((await fichaCs.getByLabel("Texto en").inputValue()) === "es", "la ficha recuerda el idioma elegido");
  await fichaCs.getByLabel("Texto en").selectOption("en");
  await fichaCs.getByText(/Counter target spell/).waitFor();
  check(true, "y se puede volver al inglés");
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "detached" });

  // Filtro rojo
  await page.getByRole("button", { name: "Rojo" }).click();
  await page.waitForURL(/colors=R/);
  await page.waitForFunction(() => document.querySelectorAll("main ul[aria-label='Cartas'] > li").length === 1);
  check((await tiles.first().textContent()).includes("Lightning Bolt"), "filtro R deja solo Lightning Bolt");
  await page.getByRole("button", { name: "Rojo" }).click();
  await page.getByRole("button", { name: "Azul" }).click();
  await page.waitForURL(/colors=U/);
  await page.waitForFunction(() => document.querySelectorAll("main ul[aria-label='Cartas'] > li").length === 1);
  check((await tiles.first().textContent()).includes("Counterspell"), "filtro U deja solo Counterspell");

  // Escribir un nombre y enseguida tocar un color no pierde ninguno de los dos filtros
  await page.goto(`${BASE}/collection`);
  await page.getByRole("searchbox", { name: "Nombre" }).fill("bolt");
  await page.getByRole("button", { name: "Rojo" }).click();
  await page.waitForTimeout(1200);
  const url = new URL(page.url());
  check(
    url.searchParams.get("q") === "bolt" && url.searchParams.get("colors") === "R",
    `nombre + color rápido conserva ambos filtros (${url.search})`,
  );

  // Expansiones: progreso del set y cartas que faltan
  await page.goto(`${BASE}/sets`);
  await page.getByRole("link", { name: /cartas? distintas?/ }).first().click();
  await page.waitForURL(/\/sets\/[a-z0-9]+$/);
  const progress = page.getByRole("progressbar", { name: "Progreso de la expansión" });
  await progress.waitFor({ timeout: 60000 });
  const have = Number(await progress.getAttribute("aria-valuenow"));
  const setTotal = Number(await progress.getAttribute("aria-valuemax"));
  check(have >= 1 && setTotal > have, `progreso del set: ${have} de ${setTotal}`);
  await page.getByRole("link", { name: /^Me faltan/ }).click();
  await page.waitForURL(/show=missing/);
  const missingLinks = page.locator("main ul").getByRole("link", { name: /^Agregar / });
  await missingLinks.first().waitFor();
  check((await missingLinks.count()) === setTotal - have, "'Me faltan' lista exactamente las que faltan");
  const missingName = (await missingLinks.first().getAttribute("aria-label")).replace(/^Agregar /, "");
  await missingLinks.first().click();
  await page.waitForURL(/\/add\?name=/);
  await page.getByRole("region", { name: "Ediciones" }).waitFor({ timeout: 60000 });
  check(
    (await page.getByRole("combobox").inputValue()) === missingName,
    `'Agregar' desde una faltante abre el buscador con ${missingName}`,
  );

  // Búsqueda por nombre sin resultados
  await page.goto(`${BASE}/collection?q=zzzz`);
  await page.getByText("Ninguna carta coincide").waitFor();
  check(true, "filtro sin resultados muestra mensaje");

  // + y − y quitar
  await page.goto(`${BASE}/collection?q=bolt`);
  await page.getByRole("button", { name: "Agregar una copia de Lightning Bolt" }).focus();
  await page.keyboard.press("Enter");
  await page.getByText("×4").waitFor();
  await page.waitForTimeout(800);
  check(true, "+ sube a ×4");
  check(
    (await page.evaluate(() => document.activeElement?.getAttribute("aria-label"))) ===
      "Agregar una copia de Lightning Bolt",
    "el foco sigue en el botón + tras actualizar",
  );
  for (let i = 0; i < 4; i++) {
    await page.getByRole("button", { name: "Quitar una copia de Lightning Bolt" }).click();
    await page.waitForTimeout(400);
  }
  await page.getByText("Ninguna carta coincide").waitFor();
  check(true, "− hasta 0 borra la entrada");

  // Móvil
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    storageState: await ctx.storageState(),
  });
  const mp = await mobile.newPage();
  await mp.goto(`${BASE}/collection`);
  await settle(mp);
  await mp.screenshot({ path: `${SHOTS}/4-movil-coleccion.png`, fullPage: true });
  const overflow = await mp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  check(!overflow, "sin scroll horizontal en móvil");
  const tabs = mp.getByRole("navigation", { name: "Navegación principal" });
  check(
    (await tabs.isVisible()) && (await tabs.getByRole("link").count()) === 5,
    "barra inferior en móvil con 5 destinos",
  );
  await mp.goto(`${BASE}/add`);
  await mp.getByRole("combobox").fill("Llanowar");
  await mp.getByRole("option", { name: "Llanowar Elves", exact: true }).click();
  await mp.getByRole("region", { name: "Ediciones" }).getByRole("button").first().waitFor();
  await settle(mp);
  await mp.screenshot({ path: `${SHOTS}/5-movil-agregar.png` });

  // Cerrar sesión y segundo usuario no ve nada del primero
  await page.getByRole("button", { name: "Cuenta" }).click();
  await page.getByRole("button", { name: "Salir" }).click();
  await page.waitForURL("**/login");
  check(true, "salir lleva a /login");
  await register(page, `b${stamp}@test.com`);
  await page.getByRole("heading", { name: "Tu gabinete está vacío" }).waitFor();
  check(true, "segundo usuario no ve las cartas del primero");

  // Login del primero con contraseña errada y luego correcta
  await page.getByRole("button", { name: "Cuenta" }).click();
  await page.getByRole("button", { name: "Salir" }).click();
  await page.waitForURL("**/login");
  await page.getByLabel("Email").fill(emailA.toUpperCase());
  await page.getByLabel("Contraseña").fill("mala-clave");
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.getByText("Email o contraseña incorrectos.").waitFor().catch(async (e) => {
    await page.screenshot({ path: `${SHOTS}/fallo-login.png` });
    console.log("URL al fallar:", page.url());
    throw e;
  });
  check(true, "contraseña errada muestra error");
  await page.getByLabel("Contraseña").fill("secreto123");
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL("**/collection");
  check((await tiles.count()) === 1, "login con email en mayúsculas entra y ve su Counterspell");

  // Idioma: una copia en español guarda su nombre impreso e imagen, y usa el precio en inglés como referencia
  await page.goto(`${BASE}/add?name=${encodeURIComponent("Lightning Bolt")}`);
  await page.getByRole("region", { name: "Ediciones" }).getByRole("button", { name: /M11 #149/ }).click();
  const langForm = page.getByRole("form", { name: "Agregar a la colección" });
  await langForm.getByLabel("Idioma").selectOption("es");
  check((await langForm.textContent()).includes("ref. inglés"), "el precio se marca como referencia en inglés");
  await langForm.getByRole("button", { name: /^Agregar/ }).click();
  const added = await page.getByText(/Agregaste/).textContent();
  check(/Relámpago \(M11, español\)/.test(added), `aviso en español: "${added}"`);
  await page.goto(`${BASE}/collection?q=${encodeURIComponent("relámp")}`);
  await page.getByRole("heading", { name: "Relámpago" }).waitFor();
  // Scryfall solo tiene una imagen de relleno en español para M11 #149: se debe usar la de inglés.
  const esImg = await page.locator("main ul[aria-label='Cartas'] > li img").first().getAttribute("src");
  check(!esImg.includes("13998516"), "sin imagen real en español, la ficha usa la de inglés");

  // Buscar por el nombre en español
  await page.goto(`${BASE}/add`);
  await page.getByRole("combobox").fill("contrahechizo");
  await page.getByRole("option", { name: "Contrahechizo (Counterspell)" }).click();
  await page.getByRole("region", { name: "Ediciones" }).getByRole("button").first().click();
  const esForm = page.getByRole("form", { name: "Agregar a la colección" });
  check((await esForm.getByLabel("Idioma").inputValue()) === "es", "buscar en español encuentra la carta y elige idioma español");

  // Mazos: copias físicas, avisos de formato y exportar a Excel
  await page.goto(`${BASE}/decks`);
  await page.getByText("Aún no tienes mazos").waitFor();
  check((await page.getByLabel("Nombre").inputValue()) === "Mazo 1", "el primer mazo se sugiere como Mazo 1");
  await page.getByText("Standard", { exact: true }).click();
  await page.getByRole("button", { name: "Crear mazo" }).click();
  await page.waitForURL(/\/decks\/[0-9a-f-]{36}$/);
  await page.getByRole("heading", { name: "Mazo 1", level: 1 }).waitFor();
  check(true, "crear mazo Standard lleva a su página");
  const panel = page.getByRole("region", { name: "Agregar de mi colección" });
  await panel.getByRole("searchbox").fill("Counter");
  const addMain = panel.getByRole("button", { name: "Poner 1 Counterspell en principal" });
  await addMain.click();
  await panel.getByText("Pusiste 1 en principal.").waitFor();
  const mainZone = page.getByRole("region", { name: /^Principal/ });
  await mainZone.getByText("Counterspell").waitFor();
  check(true, "la carta queda en el principal");
  await page.waitForFunction(() =>
    [...document.querySelectorAll("button")].some(
      (b) => b.getAttribute("aria-label") === "Poner 1 Counterspell en principal" && b.disabled,
    ),
  );
  check(true, "sin copias libres no deja agregar más desde la colección");
  await mainZone.getByRole("button", { name: "Poner otra copia de Counterspell en el mazo" }).click();
  await mainZone.getByText("No te quedan copias libres de esa carta.").waitFor();
  check(true, "el + del mazo avisa que no hay más copias");
  check(
    (await page.textContent("main")).includes("al menos 60 cartas (llevas 1)"),
    "aviso de Standard: mínimo 60 cartas",
  );
  await settle(page);
  await page.screenshot({ path: `${SHOTS}/6-mazo-standard.png`, fullPage: true });

  await page.goto(`${BASE}/collection?q=Counterspell`);
  const cTile = page.locator("main ul[aria-label='Cartas'] > li").filter({ hasText: "Counterspell" });
  check((await cTile.textContent()).includes("Mazo 1 (1)"), "la ficha dice en qué mazo está");
  await cTile.getByRole("button", { name: "Quitar una copia de Counterspell" }).click();
  await cTile.getByRole("alert").filter({ hasText: "en mazos" }).waitFor();
  check(true, "no deja restar copias que están en un mazo");

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "Exportar a Excel" }).click(),
  ]);
  const xlsxPath = `${SHOTS}/export.xlsx`;
  await download.saveAs(xlsxPath);
  const ExcelJS = createRequire(`${process.cwd()}/package.json`)("exceljs");
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(xlsxPath);
  const sheet = wb.getWorksheet("Colección");
  const cols = sheet.getRow(1).values;
  const col = (r, name) => r.getCell(cols.indexOf(name)).value;
  let csRow;
  sheet.eachRow((r) => {
    if (col(r, "Nombre") === "Counterspell") csRow = r;
  });
  check(csRow && col(csRow, "Mazos") === "Mazo 1 (1)", "Excel: columna Mazos");
  check(/counter target spell/i.test(String(col(csRow, "Texto"))), "Excel: texto de la carta");
  check(!cols.includes("Imagen") && col(csRow, "Identidad de color") === "U", "Excel: sin imágenes, con identidad de color");
  check(wb.getWorksheet("Mazos").getRow(2).getCell(1).value === "Mazo 1", "Excel: hoja Mazos");

  await page.goto(`${BASE}/decks`);
  check((await page.getByLabel("Nombre").inputValue()) === "Mazo 2", "el siguiente se sugiere como Mazo 2");
  await page.getByRole("button", { name: "Crear mazo" }).click();
  await page.waitForURL(/\/decks\/[0-9a-f-]{36}$/);
  await page.getByRole("heading", { name: "Mazo 2", level: 1 }).waitFor();
  const panel2 = page.getByRole("region", { name: "Agregar de mi colección" });
  await panel2.getByRole("searchbox").fill("relámp");
  await panel2.getByRole("button", { name: "Poner 1 Relámpago en comandante" }).click();
  await page.getByText("El comandante debe ser una criatura legendaria: Lightning Bolt.").waitFor();
  check(true, "aviso de Commander: el comandante debe ser criatura legendaria");
  await settle(page);
  await page.screenshot({ path: `${SHOTS}/7-mazo-commander.png`, fullPage: true });
  await page.getByLabel("Zona de Relámpago").selectOption("main");
  await page.getByText("Elige una criatura legendaria de tu colección").waitFor();
  check(true, "mover la carta del comandante al principal");
  await page.getByRole("button", { name: "Ver Relámpago en grande" }).click();
  await page.getByRole("dialog", { name: /Relámpago/ }).waitFor();
  check(true, "en el mazo, la carta abre su ficha");
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "detached" });

  const mobileDeck = await browser.newContext({
    viewport: { width: 390, height: 844 },
    storageState: await ctx.storageState(),
  });
  const md = await mobileDeck.newPage();
  await md.goto(page.url());
  await settle(md);
  await md.screenshot({ path: `${SHOTS}/8-movil-mazo.png`, fullPage: true });
  check(!(await md.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)), "mazo sin scroll horizontal en móvil");

  await page.getByRole("button", { name: "Borrar mazo" }).click();
  await page.getByRole("button", { name: "Sí, borrar" }).click();
  await page.waitForURL("**/decks");
  await settle(page);
  await page.screenshot({ path: `${SHOTS}/9-mazos.png`, fullPage: true });
  check((await page.locator("main ul[aria-label='Mazos'] > li").count()) === 1, "borrar el mazo deja solo Mazo 1");

  // Perfil público: configurar, marcar para cambio, ver sin sesión y desactivar
  const handle = `a${stamp}`;
  await page.goto(`${BASE}/perfil`);
  await page.getByLabel("Apodo").fill("login");
  await page.getByRole("button", { name: "Guardar perfil" }).click();
  await page.getByText("Ese apodo está reservado.").waitFor();
  check(true, "apodo reservado muestra error");
  await page.getByLabel("Apodo").fill(handle);
  await page.getByLabel("Hacer público mi gabinete").check();
  await page.getByRole("checkbox", { name: "Commander" }).check();
  await page.getByLabel("Mazo destacado").selectOption({ label: "Mazo 1 (Standard)" });
  await page.getByLabel("Enlace de contacto").fill("https://wa.me/573001112233");
  await page.getByLabel("Sobre mí").fill("Juego Commander los viernes.");
  await page.getByRole("button", { name: "Guardar perfil" }).click();
  await page.getByText("Guardaste tu perfil.").waitFor();
  check((await page.textContent("main")).includes(`/u/${handle}`), "muestra el enlace público");

  await page.getByRole("button", { name: "Cambiar avatar" }).click();
  await page.getByRole("combobox", { name: "¿De qué carta?" }).fill("Llanowar");
  await page.getByRole("option", { name: "Llanowar Elves", exact: true }).click();
  await page.getByRole("group", { name: "Ediciones de Llanowar Elves" }).getByRole("button").first().click();
  await page.getByText("Guardaste tu avatar.").waitFor();
  check(true, "elige el arte de una carta como avatar");

  // Counterspell está en Mazo 1 (sin copias libres); Relámpago está libre.
  for (const q of ["Counterspell", "relámp"]) {
    await page.goto(`${BASE}/collection?q=${encodeURIComponent(q)}`);
    const t = page.locator("main ul[aria-label='Cartas'] > li").first();
    await t.getByRole("button", { name: "La cambio / la vendo" }).click();
    await t.getByRole("button", { name: "La cambio / la vendo", pressed: true }).waitFor();
    await page.waitForLoadState("networkidle");
  }
  check(true, "marca Counterspell y Relámpago para cambio");

  const anon = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const ap = await anon.newPage();
  const res = await ap.goto(`${BASE}/u/${handle}`);
  check(res.status() === 200, "el perfil se ve sin sesión");
  const pubText = await ap.textContent("main");
  check(pubText.includes("Juego Commander los viernes."), "muestra la frase");
  check((await ap.locator("#perfil-cabecera img[src*='art_crop']").count()) === 1, "el avatar se ve en el perfil público");
  check(!pubText.includes(emailA) && !/\bNM\b/.test(pubText), "no muestra email ni estado");
  const pubTile = ap.locator("main ul[aria-label='Cartas'] > li").filter({ hasText: "Relámpago" });
  check((await pubTile.textContent()).includes("Para cambio"), "sello Para cambio en la carta libre");
  const ask = await pubTile.getByRole("link", { name: "Preguntar por esta carta" }).getAttribute("href");
  check(ask.startsWith("https://wa.me/573001112233?text=") && ask.includes("Lightning%20Bolt"), `WhatsApp con mensaje: ${ask}`);
  const csTile = ap.locator("main ul[aria-label='Cartas'] > li").filter({ hasText: "Counterspell" });
  check(
    !(await csTile.textContent()).includes("Para cambio") &&
      (await csTile.getByRole("link", { name: "Preguntar por esta carta" }).count()) === 0,
    "una carta marcada pero puesta en un mazo no sale para cambio",
  );
  await pubTile.getByRole("button", { name: /en grande/ }).click();
  const pf = ap.getByRole("dialog");
  await pf.getByRole("link", { name: "Preguntar por esta carta" }).waitFor();
  const pfText = await pf.textContent();
  check(
    !/\bNM\b|Casi nueva|Mazo 1/.test(pfText) && !pfText.includes("US$"),
    "la ficha pública no muestra estado, mazos ni precios ocultos",
  );
  await ap.keyboard.press("Escape");
  await pf.waitFor({ state: "detached" });
  await settle(ap);
  await ap.screenshot({ path: `${SHOTS}/10-perfil-publico.png`, fullPage: true });
  await ap.getByRole("link", { name: /Mazos \(1\)/ }).click();
  await ap.getByRole("link", { name: /Mazo 1/ }).last().click();
  await ap.waitForURL(/\/decks\//);
  await ap.getByText("Counterspell").waitFor();
  check(true, "el mazo se ve en solo lectura");
  await ap.goto(`${BASE}/jugadores?q=${handle}`);
  check((await ap.textContent("main")).includes(`@${handle}`), "aparece en /jugadores");
  check((await ap.locator("main img[src*='art_crop']").count()) >= 1, "con su avatar en /jugadores");
  await settle(ap);
  await ap.screenshot({ path: `${SHOTS}/11-jugadores.png`, fullPage: true });
  const mobAnon = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mpp = await mobAnon.newPage();
  await mpp.goto(`${BASE}/u/${handle}`);
  await settle(mpp);
  await mpp.screenshot({ path: `${SHOTS}/12-movil-perfil.png`, fullPage: true });
  check(!(await mpp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)), "perfil sin scroll horizontal en móvil");

  await page.goto(`${BASE}/perfil`);
  await page.getByLabel("Hacer público mi gabinete").uncheck();
  await page.getByRole("button", { name: "Guardar perfil" }).click();
  await page.getByText("Guardaste tu perfil.").waitFor();
  check((await ap.goto(`${BASE}/u/${handle}`)).status() === 404, "al desactivarlo, el perfil da 404");
  await ap.goto(`${BASE}/jugadores?q=${handle}`);
  check(!(await ap.textContent("main")).includes(`@${handle}`), "y desaparece de /jugadores");

  // Paginación: el perfil público real (dacelei) tiene más de 60 entradas.
  const rp = await ap.context().newPage();
  await rp.goto(`${BASE}/u/dacelei`);
  const pager = rp.getByRole("navigation", { name: "Páginas" });
  await pager.waitFor();
  const cardTiles = rp.locator("main ul[aria-label='Cartas'] > li");
  check((await cardTiles.count()) === 60, "la colección pública muestra 60 cartas por página");
  const firstOfPage1 = await cardTiles.first().textContent();
  await pager.getByRole("link", { name: "2", exact: true }).click();
  await rp.waitForURL(/page=2/);
  await rp.waitForFunction((t) => document.querySelector("main ul[aria-label='Cartas'] > li")?.textContent !== t, firstOfPage1);
  check((await pager.getByRole("link", { name: "2", exact: true }).getAttribute("aria-current")) === "page", "el paginador marca la página 2");
  await rp.getByPlaceholder("Buscar por nombre, en inglés o español").fill("a");
  await rp.waitForURL((u) => u.searchParams.get("q") === "a");
  check(!new URL(rp.url()).searchParams.has("page"), "al filtrar se vuelve a la página 1");
  await rp.goto(`${BASE}/u/dacelei?page=abc`);
  check((await rp.locator("main ul[aria-label='Cartas'] > li").count()) === 60, "?page=abc muestra la página 1");
  await rp.goto(`${BASE}/u/dacelei?page=999`);
  check((await rp.locator("main ul[aria-label='Cartas'] > li").count()) > 0, "una página fuera de rango muestra la última");
  await rp.goto(`${BASE}/jugadores`);
  check((await rp.getByRole("link", { name: "Ver más" }).count()) === 0, "/jugadores ya no usa 'Ver más'");

  // Volver arriba
  await rp.goto(`${BASE}/u/dacelei`);
  const up = rp.getByRole("button", { name: "Volver arriba" });
  check((await up.count()) === 0 || !(await up.isVisible()), "volver arriba no aparece al cargar");
  await rp.mouse.wheel(0, 4000);
  await up.waitFor({ state: "visible" });
  await up.click();
  await rp.waitForFunction(() => window.scrollY === 0, null, { timeout: 5000 });
  check(true, "volver arriba aparece al bajar y sube al inicio");
  check(await rp.evaluate(() => document.activeElement?.matches("a[href]")), "el foco queda arriba, en el primer enlace");
  await rp.setViewportSize({ width: 390, height: 844 });
  await rp.mouse.wheel(0, 4000);
  await up.waitFor({ state: "visible" });
  const [btn, nav] = await rp.evaluate(() => {
    const b = document.querySelector('[aria-label="Volver arriba"]').getBoundingClientRect();
    const bars = [...document.querySelectorAll("nav")].map((n) => n.getBoundingClientRect()).filter((r) => r.bottom >= innerHeight - 1 && r.top > innerHeight / 2);
    return [b.bottom, bars.length ? Math.min(...bars.map((r) => r.top)) : innerHeight];
  });
  check(btn <= nav, "en móvil el botón queda encima de la barra inferior");
  await rp.screenshot({ path: `${SHOTS}/volver-arriba-390.png` });
  await rp.close();

  console.log("\nE2E OK");
} finally {
  await browser.close();
}
