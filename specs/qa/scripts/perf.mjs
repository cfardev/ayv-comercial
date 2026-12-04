// RNF-3 (< 2 s) on ~1000 products / ~5000 sales. Sequential requests, 3 warm-ups, 20 measured runs each.
import { api, check, login, q, summary, db } from "./lib.mjs";
const T = { admin: await login("admin"), seller: await login("vendedor"), bill: await login("facturador"), inv: await login("inventario") };
const today = new Date(Date.now() - 6 * 3600e3).toISOString().slice(0, 10);
const yearAgo = new Date(Date.now() - 6 * 3600e3 - 365 * 86400e3).toISOString().slice(0, 10);
const N = 20, rows = [];
async function measure(name, fn) {
  for (let i = 0; i < 3; i++) await fn(i);
  const ms = [];
  for (let i = 0; i < N; i++) { const r = await fn(i + 3); if (r.status >= 400) throw new Error(`${name}: ${r.status} ${r.text.slice(0, 200)}`); ms.push(r.ms); }
  ms.sort((a, b) => a - b);
  const p = (x) => ms[Math.min(ms.length - 1, Math.floor(x * ms.length))];
  rows.push({ name, p50: p(0.5), p95: p(0.95), max: ms.at(-1) });
  check(`RNF-3 ${name}: p95 < 2 s`, p(0.95) < 2000, `p50 ${p(0.5).toFixed(0)} ms, p95 ${p(0.95).toFixed(0)} ms, máx ${ms.at(-1).toFixed(0)} ms`);
}
const terms = ["Refrigeradora", "modelo 45", "PERF000000777", "Mabe", "Licuadora modelo 9", "Oster"];
await measure("Búsqueda de productos en la venta (GET /api/stock?search)", (i) => api(T.seller, "GET", `/api/stock?search=${encodeURIComponent(terms[i % terms.length])}&limit=10`));
await measure("Búsqueda en Productos (GET /api/products?search)", (i) => api(T.admin, "GET", `/api/products?search=${encodeURIComponent(terms[i % terms.length])}&limit=10`));
const cust = "perf-c-1";
const saleIds = [];
await measure("Registro de una venta (POST /api/sales, 2 líneas)", async (i) => {
  const r = await api(T.seller, "POST", "/api/sales", { customerId: cust, items: [{ productId: `perf-p-${1 + i}`, warehouseId: "warehouse-1", quantity: 1 }, { productId: `perf-p-${500 + i}`, warehouseId: "warehouse-2", quantity: 2 }] });
  if (r.json.status === "CONFIRMED") saleIds.push(r.json.id);
  return r;
});
await measure("Emisión de una factura (POST /api/invoices)", (i) => api(T.bill, "POST", "/api/invoices", { saleId: saleIds[i] }));
await measure("Listado de ventas ADMIN (GET /api/sales)", () => api(T.admin, "GET", "/api/sales?limit=10"));
await measure("Búsqueda de factura por número (GET /api/invoices?number)", (i) => api(T.bill, "GET", `/api/invoices?number=${1000 + i}`));
await measure("Kardex (GET /api/inventory-movements)", () => api(T.inv, "GET", "/api/inventory-movements?limit=10"));
await measure("Alertas (GET /api/alerts/low-stock)", () => api(T.inv, "GET", "/api/alerts/low-stock"));
await measure("Reporte más vendidos, 1 año, lista completa", () => api(T.admin, "GET", `/api/reports/product-movement?order=top&limit=all&from=${yearAgo}&to=${today}`));
await measure("Reporte menos vendidos, 1 año, lista completa", () => api(T.admin, "GET", `/api/reports/product-movement?order=bottom&limit=all&from=${yearAgo}&to=${today}`));
await measure("Reporte ventas por vendedor, 1 año", () => api(T.admin, "GET", `/api/reports/sales-by-seller?from=${yearAgo}&to=${today}`));
await measure("Reporte ROI por entrada (FIFO), 1 año", () => api(T.admin, "GET", `/api/reports/roi-by-entry?from=${yearAgo}&to=${today}`));
const n = (await q("select (select count(*) from products)::int p, (select count(*) from sales)::int s, (select count(*) from invoices)::int i"))[0];
console.log(`\nVolumen: ${n.p} productos, ${n.s} ventas, ${n.i} facturas`);
console.log("| Operación | p50 (ms) | p95 (ms) | máx (ms) |\n|---|--:|--:|--:|");
for (const r of rows) console.log(`| ${r.name} | ${r.p50.toFixed(0)} | ${r.p95.toFixed(0)} | ${r.max.toFixed(0)} |`);
process.exitCode = summary();
await db.end();
