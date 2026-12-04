// RNF-2/RNF-8: every screen at 375 px per role, horizontal overflow check, console errors, screenshots; role menus vs. spec 05-ui.
import { chromium, firefox } from "playwright-core";
import { readFileSync, mkdirSync } from "node:fs";
import { api, db, login, q, WORK } from "./lib.mjs";
import { APP, hScroll } from "./ui.mjs";
const [kind = "chromium", mode = "full"] = process.argv.slice(2);
const HOME = process.env.HOME;
// Browsers already on this machine (Playwright 1.65.2 builds and the installed Chrome); override with QA_BROWSER_EXE.
const exe = process.env.QA_BROWSER_EXE ?? { chromium: `${HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`, chrome: "/usr/bin/google-chrome", firefox: `${HOME}/.cache/ms-playwright/firefox-1572/firefox/firefox` }[kind];
const browser = await (kind === "firefox" ? firefox : chromium).launch({ executablePath: exe, headless: true });
const ids = JSON.parse(readFileSync(`${WORK}/ids.json`, "utf8"));
// Screens that need state: a sale waiting for authorization and one rejected back to the seller.
{
  const seller = await login("vendedor");
  const admin = await login("admin");
  const prod = (await q("select id from products where id like 'perf-p-%' order by id limit 3")).map((p) => p.id);
  const [p1, p2, p3] = prod.length === 3 ? prod : [ids.A, ids.A, ids.A];
  await api(seller, "POST", "/api/sales", { customerId: ids.cust, items: [{ productId: p1, warehouseId: "warehouse-1", quantity: 1, unitDiscount: 180 }, { productId: p2, warehouseId: "warehouse-2", quantity: 3, unitDiscount: 20 }] });
  const r = await api(seller, "POST", "/api/sales", { customerId: ids.cust, items: [{ productId: p3, warehouseId: "warehouse-1", quantity: 1, unitDiscount: 150 }] });
  await api(admin, "POST", `/api/sales/${r.json.id}/reject`, { reason: "Revisar el descuento con el cliente" });
  Object.assign(ids, { rejected: r.json.id, product: p1, invoice: ids.invoice1, sale: ids.sale1, entry: ids.entry1 });
}
await db.end();
const OUT = new URL("..", import.meta.url).pathname.replace(/\/$/, "");
mkdirSync(OUT, { recursive: true });
const results = [];
const sessions = {};
async function session(user, width) {
  const key = `${user}-${width}`;
  if (sessions[key]) return sessions[key];
  const ctx = await browser.newContext({ viewport: { width, height: 812 }, locale: "es-NI", timezoneId: "America/Managua" });
  const page = await ctx.newPage();
  page.errs = [];
  page.on("pageerror", (e) => page.errs.push(String(e).slice(0, 160)));
  page.on("console", (m) => m.type() === "error" && page.errs.push(m.text().slice(0, 160)));
  await page.goto(`${APP}/login`);
  await page.getByLabel(/usuario/i).fill(user);
  await page.getByLabel(/contraseña/i).fill("Ayv12345");
  await page.getByRole("button", { name: /iniciar sesión/i }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 15000 });
  sessions[key] = page;
  return page;
}
async function shot(name, user, path, { before, width = 375, screenshot = mode === "full" } = {}) {
  const page = await session(user, width);
  page.errs.length = 0;
  await page.goto(`${APP}${path}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(400);
  if (before) await before(page);
  await page.waitForTimeout(300);
  const { sw, cw } = await hScroll(page);
  const url = new URL(page.url()).pathname;
  if (screenshot) await page.screenshot({ path: `${OUT}/${name}.png` });
  else if (mode === "smoke" && ["venta-nueva", "facturacion", "reportes"].includes(name)) await page.screenshot({ path: `${OUT}/navegador-${kind}-${name}.png` });
  // Known, cosmetic: UploadThing's route-config GET has no Authorization header (see qa-report).
  const errs = page.errs.filter((e) => !(e.includes("401") && /productos\/|marcas/.test(path)));
  const ok = sw <= cw && errs.length === 0;
  results.push({ name, user, path, landed: url, sw, cw, errs: [...page.errs], ok });
  console.log(`${ok ? "OK  " : "FAIL"} ${name.padEnd(28)} ${user.padEnd(10)} ${path} → ${url} scrollWidth=${sw}/${cw}${page.errs.length ? " errors=" + JSON.stringify(page.errs) : ""}`);
}
// Login (no session)
{
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
  const p = await ctx.newPage();
  await p.goto(`${APP}/login`);
  const { sw, cw } = await hScroll(p);
  if (mode === "full") await p.screenshot({ path: `${OUT}/login.png` });
  console.log(`${sw <= cw ? "OK  " : "FAIL"} login scrollWidth=${sw}/${cw}`);
  results.push({ name: "login", ok: sw <= cw, sw, cw });
}
await shot("inicio-admin", "admin", "/");
await shot("menu-movil-admin", "admin", "/", { before: async (p) => { await p.getByRole("button", { name: /toggle sidebar/i }).first().click(); await p.waitForTimeout(500); } });
await shot("inicio-vendedor", "vendedor", "/");
await shot("inicio-inventario", "inventario", "/");
await shot("inicio-facturador", "facturador", "/");
await shot("ventas-admin", "admin", "/ventas");
await shot("venta-nueva", "vendedor", "/ventas/nueva", { before: async (p) => {
  await p.getByRole("button", { name: /agregar producto/i }).click();
  await p.getByPlaceholder("Nombre, marca o código…").fill("modelo 45");
  await p.waitForTimeout(900);
  await p.keyboard.press("Enter");
  await p.waitForTimeout(400);
} });
await shot("venta-detalle-rechazada", "vendedor", `/ventas/${ids.rejected}`);
await shot("autorizaciones", "admin", "/ventas/autorizaciones");
await shot("autorizar-confirmacion", "admin", "/ventas/autorizaciones", { before: async (p) => {
  await p.getByRole("button", { name: /^autorizar$/i }).first().click();
  await p.getByRole("alertdialog").waitFor({ timeout: 5000 });
} });
await shot("facturacion", "facturador", "/facturacion");
await shot("factura-impresion", "facturador", `/facturacion/${ids.invoice}`);
await shot("clientes", "facturador", "/clientes");
await shot("cliente-nuevo", "vendedor", "/clientes/nuevo");
await shot("cliente-editar-empresa", "facturador", `/clientes/${ids.company}/editar`);
await shot("existencias", "vendedor", "/inventario/existencias");
await shot("productos", "inventario", "/productos");
await shot("producto-nuevo", "inventario", "/productos/nuevo");
await shot("producto-editar", "inventario", `/productos/${ids.product}/editar`);
await shot("entradas", "inventario", "/inventario/entradas");
await shot("entrada-nueva", "inventario", "/inventario/entradas/nueva");
await shot("entrada-detalle", "inventario", `/inventario/entradas/${ids.entry}`);
await shot("movimientos", "inventario", "/inventario/movimientos");
await shot("alertas", "admin", "/alertas");
await shot("proveedores", "inventario", "/proveedores");
await shot("proveedor-nuevo", "inventario", "/proveedores/nuevo");
await shot("proveedor-editar", "inventario", `/proveedores/${ids.supplier}/editar`);
await shot("marcas", "inventario", "/marcas");
await shot("reportes", "admin", "/reportes", { before: async (p) => { await p.getByRole("button", { name: /generar/i }).click(); await p.waitForTimeout(1200); } });
await shot("usuarios", "admin", "/usuarios");
// Route without permission → home with notice
await shot("sin-permiso-vendedor-usuarios", "vendedor", "/usuarios", { screenshot: false });
const denied = results.at(-1);
denied.ok = denied.landed === "/";
console.log(`${denied.ok ? "OK  " : "FAIL"} ruta sin permiso redirige al inicio: ${denied.landed}`);
// Edit pages survive a reload (no router state)
for (const [path, label, user] of [[`/clientes/${ids.company}/editar`, "Empresa QA", "facturador"], [`/proveedores/${ids.supplier}/editar`, "Distribuidora", "inventario"]]) {
  const p = await session(user, 375);
  await p.goto(`${APP}${path}`);
  await p.waitForLoadState("networkidle");
  await p.reload();
  await p.waitForLoadState("networkidle");
  const val = await p.locator("form input").first().inputValue().catch(() => "");
  const ok = new URL(p.url()).pathname === path && val.includes(label);
  results.push({ name: `recarga ${path}`, ok });
  console.log(`${ok ? "OK  " : "FAIL"} recarga ${path} → ${new URL(p.url()).pathname} primer campo="${val}"`);
}
// Role menus at desktop width vs. spec 05-ui
const SPEC_MENU = {
  admin: ["Inicio", "Ventas", "Nueva venta", "Autorizaciones", "Facturación", "Clientes", "Existencias", "Productos", "Entradas", "Movimientos", "Alertas", "Proveedores", "Marcas", "Reportes", "Usuarios"],
  vendedor: ["Inicio", "Ventas", "Nueva venta", "Clientes", "Existencias"],
  inventario: ["Inicio", "Existencias", "Productos", "Entradas", "Movimientos", "Alertas", "Proveedores", "Marcas"],
  facturador: ["Inicio", "Facturación", "Clientes"],
};
for (const [user, expected] of Object.entries(SPEC_MENU)) {
  const p = await session(user, 1280);
  await p.goto(`${APP}/`);
  await p.waitForLoadState("networkidle");
  const items = (await p.locator('[data-sidebar="menu-button"]').allInnerTexts()).map((t) => t.trim()).filter((t) => expected.includes(t) || SPEC_MENU.admin.includes(t));
  const ok = JSON.stringify(items) === JSON.stringify(expected);
  results.push({ name: `menú ${user}`, ok, items });
  console.log(`${ok ? "OK  " : "FAIL"} menú ${user}: ${items.join(", ")}`);
}
if (mode === "full") { const p = await session("admin", 1280); await p.goto(`${APP}/ventas`); await p.waitForLoadState("networkidle"); await p.screenshot({ path: `${OUT}/ventas-admin-1280.png` }); }
const bad = results.filter((r) => !r.ok);
console.log(`\n[${kind}] ${results.length - bad.length}/${results.length} OK`);
await browser.close();
process.exitCode = bad.length ? 1 : 0;
