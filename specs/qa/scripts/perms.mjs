// Permission matrix (spec 02) vs. every controller handler, per role; plus cost-leak scan and unauthenticated access.
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { api, check, summary, db, BASE, WORK } from "./lib.mjs";
const ROOT = new URL("../../..", import.meta.url).pathname.replace(/\/$/, "");
const keyFile = readFileSync(`${ROOT}/apps/api/src/auth/permissions/permission-keys.ts`, "utf8");
const KEY = Object.fromEntries([...keyFile.matchAll(/^\s+([A-Z_]+): "([^"]+)"/gm)].map((m) => [m[1], m[2]]));
const ALL = Object.values(KEY);
const crud = (m, acts) => acts.map((a) => `${m}:${a}`);
const CUST = crud("customers", ["read", "create", "update", "deactivate", "reactivate"]);
// Matrix copied from specs/spec/02-roles-permissions.md
const SPEC = {
  admin: ALL,
  vendedor: [...CUST, "products:read", "stock:read", "sales:create", "sales:read-own"],
  inventario: [...crud("suppliers", ["read", "create", "update", "deactivate", "reactivate"]), ...crud("brands", ["read", "create", "update", "deactivate", "reactivate"]), ...crud("products", ["read", "create", "update", "deactivate", "reactivate", "upload"]), "stock:read", "inventory-entries:read", "inventory-entries:create", "inventory-movements:read", "alerts:read"],
  facturador: [...CUST, "products:read", "invoices:read", "invoices:create"],
};
// Parse handlers
const files = execSync(`grep -rl '@Controller' ${ROOT}/apps/api/src --include=*.ts`, { encoding: "utf8" }).trim().split("\n");
const handlers = [];
for (const f of files) {
  const src = readFileSync(f, "utf8");
  const ci = src.indexOf("export class");
  const header = src.slice(0, ci);
  const ctrl = (header.match(/@Controller\(\s*"?([^")]*)"?\s*\)/) || [])[1] ?? "";
  const classPerm = (header.match(/@RequirePermissions\(([\s\S]*?)\)/) || [])[1];
  const classGuard = /@UseGuards\([^)]*PermissionsGuard/.test(header);
  const re = /((?:\s*@\w+\([^@]*?\)\s*)+)\s*(?:async\s+)?(\w+)\s*\(/g;
  let m;
  while ((m = re.exec(src.slice(ci)))) {
    const http = m[1].match(/@(Get|Post|Put|Patch|Delete|All)\(\s*"?([^")]*)"?\s*\)/);
    if (!http) continue;
    const permExpr = (m[1].match(/@RequirePermissions\(([\s\S]*?)\)/) || [])[1] ?? classPerm;
    const perms = permExpr ? [...permExpr.matchAll(/PERMISSION_KEYS\.([A-Z_]+)/g)].map((x) => KEY[x[1]]) : [];
    const guard = classGuard || /@UseGuards\([^)]*PermissionsGuard/.test(m[1]);
    handlers.push({ method: http[1] === "All" ? "POST" : http[1].toUpperCase(), path: `/api/${ctrl}${http[2] ? "/" + http[2] : ""}`.replace(/\/$/, ""), perms, guard, pub: /@Public\(\)/.test(m[1]) });
  }
}
const ids = JSON.parse(readFileSync(`${WORK}/ids.json`, "utf8"));
// Handlers that only need a valid token by design: health check, own profile and role labels.
const TOKEN_ONLY = ["GET /api", "GET /api/auth/me", "GET /api/auth/roles"];
const unguarded = handlers.filter((h) => !h.pub && (!h.perms.length || !h.guard) && !TOKEN_ONLY.includes(`${h.method} ${h.path}`));
check(`Todo endpoint tiene @RequirePermissions (${handlers.length} handlers; solo token: ${TOKEN_ONLY.join(", ")})`, unguarded.length === 0, unguarded.map((h) => `${h.method} ${h.path}`).join("; "));
const today = new Date(Date.now() - 6 * 3600e3).toISOString().slice(0, 10);
function url(h) {
  const get = h.method === "GET";
  let p = h.path.replace("/*", "");
  const map = { products: ids.A, "inventory-entries": ids.entry1, sales: ids.sale1, invoices: ids.invoice1, customers: ids.cust, suppliers: ids.supplier, brands: ids.brand, users: ids.user, stock: ids.A };
  const mod = p.split("/")[2];
  p = p.replace(/:productId/, get ? ids.A : "qa-missing").replace(/:id/, get ? map[mod] ?? "qa-missing" : "qa-missing");
  if (p.startsWith("/api/reports")) p += `?from=${today}&to=${today}`;
  return p;
}
const TOK = {};
for (const u of Object.keys(SPEC)) {
  const r = await fetch(`${BASE}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: u, password: "Ayv12345" }) });
  const j = await r.json();
  TOK[u] = j.accessToken;
  const got = [...(j.user?.permissions ?? j.permissions ?? [])].filter((p) => p !== "users:delete").sort();
  check(`Permisos de ${u} = matriz de la spec`, JSON.stringify(got) === JSON.stringify([...SPEC[u]].sort()), `${got.length} vs ${SPEC[u].length}`);
}
const COST = /"(cost|unitCost|totalCost|invested|recovered|recoveredPercent|margin|previousCost|newCost|costHistory)"\s*:/;
let wrong = [], leaks = [], checked = 0;
for (const h of handlers) {
  if (h.pub || h.path === "/api") continue;
  for (const u of Object.keys(SPEC)) {
    if (h.path.startsWith("/api/auth")) continue;
    const allowed = h.perms.every((p) => SPEC[u].includes(p));
    const r = await api(TOK[u], h.method, url(h), h.method === "GET" ? undefined : {});
    checked++;
    if (allowed === (r.status === 403) || r.status === 401) wrong.push(`${u} ${h.method} ${url(h)} → ${r.status} (esperado ${allowed ? "≠403" : "403"})`);
    if (u !== "admin" && h.method === "GET" && r.status === 200 && COST.test(r.text) && !h.path.startsWith("/api/reports")) leaks.push(`${u} ${url(h)}: ${r.text.match(COST)[0]}`);
  }
}
check(`Matriz por endpoint: ${checked} combinaciones rol × endpoint`, wrong.length === 0, wrong.join("; "));
check("Cero fugas de costo en GET de SELLER, INVENTORY y BILLING", leaks.length === 0, leaks.join("; "));
// Extra list variants that could carry cost
for (const u of ["vendedor", "inventario", "facturador"]) {
  for (const p of ["/api/products?status=ALL&limit=100", `/api/products/${ids.A}`, "/api/stock?limit=100", `/api/stock/${ids.A}`, "/api/inventory-entries?limit=100", `/api/inventory-entries/${ids.entry1}`, "/api/inventory-movements?limit=100", "/api/alerts/low-stock", "/api/sales?limit=100", `/api/sales/${ids.sale1}`, "/api/invoices?limit=100", `/api/invoices/${ids.invoice1}`, "/api/invoices/pending"]) {
    const r = await api(TOK[u], "GET", p);
    if (r.status === 200 && COST.test(r.text)) leaks.push(`${u} ${p}`);
  }
}
check("Variantes de listados/detalle sin costo para roles no ADMIN", leaks.length === 0, leaks.join("; "));
const r = await api(TOK.admin, "GET", `/api/products/${ids.A}`);
check("ADMIN sí recibe cost (control positivo)", /"cost"\s*:/.test(r.text));
// Unauthenticated
const noTok = [], hook = [];
for (const h of handlers) {
  if (h.pub) continue;
  const p = url(h);
  const r1 = await api(null, h.method, p, h.method === "GET" ? undefined : {});
  if (r1.status !== 401) noTok.push(`${h.method} ${p} → ${r1.status}`);
  if (h.path.startsWith("/api/uploadthing")) continue;
  const r2 = await fetch(`${BASE}${p}`, { method: h.method, headers: { "uploadthing-hook": "callback", "content-type": "application/json" }, body: h.method === "GET" ? undefined : "{}" });
  if (r2.status !== 401) hook.push(`${h.method} ${p} → ${r2.status}`);
}
check("Sin token: todo endpoint no público → 401", noTok.length === 0, noTok.join("; "));
check("Cabecera uploadthing-hook sin token fuera de /api/uploadthing → 401", hook.length === 0, `${hook.length} endpoints abiertos: ${hook.slice(0, 6).join("; ")}`);
process.exitCode = summary();
await db.end();
