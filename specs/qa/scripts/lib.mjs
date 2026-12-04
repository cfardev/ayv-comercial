import pg from "pg";
export const BASE = process.env.QA_BASE ?? "http://127.0.0.1:4321";
export const DB_URL = process.env.QA_DATABASE_URL ?? "postgresql://ayv:ayv@127.0.0.1:54350/ayv_qa";
// Never point these scripts at production: they write data and create triggers.
if (/rlwy|railway/i.test(DB_URL) || !/@(127\.0\.0\.1|localhost):/.test(DB_URL)) throw new Error("refusing non-local DB");
export const WORK = process.env.QA_WORK ?? new URL(".", import.meta.url).pathname;
export const db = new pg.Pool({ connectionString: DB_URL, max: 5 });
export const q = async (sql, params) => (await db.query(sql, params)).rows;
let pass = 0, fail = 0;
export const results = [];
export function check(name, cond, detail = "") {
  if (cond) pass++; else fail++;
  results.push({ name, ok: !!cond, detail });
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
}
export function summary() { console.log(`\n${pass} passed, ${fail} failed`); return fail; }
export async function login(username, password = "Ayv12345") {
  const r = await fetch(`${BASE}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username, password }) });
  const j = await r.json();
  if (!j.accessToken) throw new Error(`login ${username}: ${JSON.stringify(j)}`);
  return j.accessToken;
}
export async function api(token, method, path, body) {
  const t0 = performance.now();
  const r = await fetch(`${BASE}${path}`, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const ms = performance.now() - t0;
  const text = await r.text();
  let json; try { json = JSON.parse(text); } catch { json = text; }
  return { status: r.status, json, text, ms };
}
