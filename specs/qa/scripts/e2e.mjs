// End-to-end business flows against the local QA API (T-021).
import { writeFileSync } from "node:fs";
import { api, check, login, q, summary, db, WORK } from "./lib.mjs";
const T = { admin: await login("admin"), seller: await login("vendedor"), inv: await login("inventario"), bill: await login("facturador") };
const today = new Date(Date.now() - 6 * 3600e3).toISOString().slice(0, 10); // Nicaragua day
const products = (await api(T.admin, "GET", "/api/products?limit=100")).json.data;
const [A, B, C] = products;
const suppliers = (await api(T.inv, "GET", "/api/suppliers/picker")).json;
const sup = (Array.isArray(suppliers) ? suppliers : suppliers.data)[0];
const stockOf = async (pid, wid) => (await q("select quantity from stocks where product_id=$1 and warehouse_id=$2", [pid, wid]))[0]?.quantity ?? 0;

// 1. Entrada → existencias
let r = await api(T.inv, "POST", "/api/inventory-entries", { supplierId: sup.id, warehouseId: "warehouse-1", items: [{ productId: A.id, quantity: 10, unitCost: 5000 }, { productId: B.id, quantity: 3, unitCost: 800.5 }] });
check("Entrada INVENTORY → 201", r.status === 201, `${r.status}`);
check("Entrada: INVENTORY no recibe unitCost/totalCost", !/unitCost|totalCost|"cost"/.test(r.text));
const entry1 = r.json.id;
r = await api(T.inv, "POST", "/api/inventory-entries", { supplierId: sup.id, warehouseId: "warehouse-2", items: [{ productId: A.id, quantity: 5, unitCost: 5100 }] });
check("Entrada Bodega 2 → 201", r.status === 201);
check("Existencias A: B1=10, B2=5", (await stockOf(A.id, "warehouse-1")) === 10 && (await stockOf(A.id, "warehouse-2")) === 5);
const costA = (await q("select cost from products where id=$1", [A.id]))[0].cost;
check("BR-INV-04: Product.cost = último unitCost (5100)", Number(costA) === 5100, costA);
r = await api(T.seller, "GET", `/api/stock?search=${encodeURIComponent(A.name)}`);
check("SELLER consulta existencias del producto", r.status === 200 && r.text.includes(A.id), `${r.status}`);
check("Existencias SELLER sin costo", !/"cost"|unitCost/.test(r.text));

// 2. Clientes
r = await api(T.seller, "POST", "/api/customers", { type: "INDIVIDUAL", name: "María QA", idCard: "001-010190-0000A", phone: "8888-0001", address: "Barrio QA" });
check("SELLER crea cliente natural", r.status === 201, `${r.status} ${r.text.slice(0, 120)}`);
const cust = r.json.id;
r = await api(T.bill, "POST", "/api/customers", { type: "COMPANY", name: "Empresa QA S.A.", ruc: "J0310000000001", phone: "2222-0001" });
check("BILLING crea cliente empresa", r.status === 201, `${r.status} ${r.text.slice(0, 120)}`);
const company = r.json.id;

// 3. Venta normal → factura
r = await api(T.seller, "POST", "/api/sales", { customerId: cust, items: [{ productId: A.id, warehouseId: "warehouse-1", quantity: 2, unitDiscount: 50 }] });
check("Venta normal → CONFIRMED", r.status === 201 && r.json.status === "CONFIRMED", `${r.status} ${r.json.status}`);
const sale1 = r.json.id;
check("Venta: stock B1 de A 10 → 8", (await stockOf(A.id, "warehouse-1")) === 8);
const mv = await q("select previous_quantity p, new_quantity n, type from inventory_movements where reference_id=$1", [sale1]);
check("BR-INV-02: movimiento EXIT 10→8 de la venta", mv.length === 1 && mv[0].type === "EXIT" && mv[0].p === 10 && mv[0].n === 8, JSON.stringify(mv));
check("Venta SELLER sin costo", !/"cost"|unitCost/.test(r.text));
r = await api(T.bill, "GET", "/api/invoices/pending");
check("BILLING ve la venta en pendientes de facturar", r.status === 200 && r.text.includes(sale1));
r = await api(T.bill, "POST", "/api/invoices", { saleId: sale1 });
check("Factura emitida 201", r.status === 201, `${r.status} ${r.text.slice(0, 160)}`);
const inv1 = r.json;
const expSub = 2 * (Number(A.price) - 50);
check("BR-FAC-04: subtotal = total venta, IVA 15 %", Number(inv1.subtotal) === expSub && Number(inv1.tax) === Math.round(expSub * 15) / 100 && Number(inv1.total) === Number(inv1.subtotal) + Number(inv1.tax), `${inv1.subtotal} ${inv1.tax} ${inv1.total}`);
check("BR-FAC-02: primera factura número 1 (000001)", inv1.number === 1 && (inv1.displayNumber ?? "000001") === "000001", `${inv1.number} ${inv1.displayNumber}`);
check("Venta pasa a INVOICED", (await q("select status from sales where id=$1", [sale1]))[0].status === "INVOICED");
r = await api(T.bill, "POST", "/api/invoices", { saleId: sale1 });
check("BR-FAC-01: segunda factura de la misma venta → 409", r.status === 409, `${r.status}`);
check("Factura BILLING sin costo", !/"cost"|unitCost/.test(JSON.stringify(inv1)));

// 4. Descuento alto → rechazo → corrección → autorización → factura
r = await api(T.seller, "POST", "/api/sales", { customerId: company, items: [{ productId: A.id, warehouseId: "warehouse-2", quantity: 1, unitDiscount: 150 }] });
check("Descuento 150 → PENDING_AUTHORIZATION", r.status === 201 && r.json.status === "PENDING_AUTHORIZATION", `${r.status} ${r.json.status}`);
const sale2 = r.json.id;
check("Pendiente no toca stock (B2 sigue 5)", (await stockOf(A.id, "warehouse-2")) === 5);
r = await api(T.admin, "GET", "/api/sales/pending-authorization");
check("ADMIN ve la venta en la cola", r.text.includes(sale2));
r = await api(T.admin, "POST", `/api/sales/${sale2}/reject`, { reason: "Descuento demasiado alto" });
check("Rechazo → IN_PROGRESS", r.status === 201 || r.status === 200 ? r.json.status === "IN_PROGRESS" : false, `${r.status} ${r.json.status}`);
r = await api(T.bill, "POST", "/api/invoices", { saleId: sale2 });
check("Venta rechazada no se factura (409)", r.status === 409, `${r.status}`);
r = await api(T.seller, "PUT", `/api/sales/${sale2}`, { customerId: company, items: [{ productId: A.id, warehouseId: "warehouse-2", quantity: 1, unitDiscount: 120 }] });
check("Corrección (descuento 120) → PENDING_AUTHORIZATION otra vez", r.status === 200 && r.json.status === "PENDING_AUTHORIZATION", `${r.status} ${r.json.status}`);
r = await api(T.admin, "POST", `/api/sales/${sale2}/authorize`);
check("Autorización → CONFIRMED", (r.status === 201 || r.status === 200) && r.json.status === "CONFIRMED", `${r.status} ${r.json.status}`);
check("Stock B2 5 → 4 al autorizar", (await stockOf(A.id, "warehouse-2")) === 4);
r = await api(T.bill, "POST", "/api/invoices", { saleId: sale2 });
check("Factura de la venta autorizada → número 2", r.status === 201 && r.json.number === 2, `${r.status} ${r.json.number}`);

// 5. Alerta de stock bajo tras una venta
r = await api(T.admin, "PATCH", `/api/products/${B.id}/threshold`, { lowStockThreshold: 2 });
check("ADMIN define umbral 2", r.status === 200, `${r.status} ${r.text.slice(0, 120)}`);
const before = (await api(T.inv, "GET", "/api/alerts/low-stock/count")).json;
const hadB1 = (await api(T.inv, "GET", "/api/alerts/low-stock?limit=100")).json.some((a) => a.productId === B.id && a.warehouseId === "warehouse-1");
check("Antes de la venta B (3 en B1) no alerta en B1", !hadB1);
r = await api(T.seller, "POST", "/api/sales", { customerId: cust, items: [{ productId: B.id, warehouseId: "warehouse-1", quantity: 1 }] });
check("Venta de B (3 → 2)", r.status === 201 && r.json.status === "CONFIRMED");
const alerts = (await api(T.inv, "GET", "/api/alerts/low-stock?limit=100")).json;
const after = (await api(T.inv, "GET", "/api/alerts/low-stock/count")).json;
check("Alerta de B en Bodega 1 aparece tras la venta", alerts.some((a) => a.productId === B.id && a.warehouseId === "warehouse-1"), JSON.stringify(alerts.find((a) => a.productId === B.id)));
check("Contador de alertas sube en 1", (after.count ?? after) === (before.count ?? before) + 1, `${JSON.stringify(before)} → ${JSON.stringify(after)}`);
check("Alertas INVENTORY sin costo", !/"cost"|unitCost/.test(JSON.stringify(alerts)));

// 6. Reportes del periodo
r = await api(T.admin, "GET", `/api/reports/product-movement?from=${today}&to=${today}&order=top`);
const topA = r.json.data?.find((x) => x.productId === A.id);
check("Reporte más vendidos: A con 3 unidades", r.status === 200 && topA && Number(topA.unitsSold ?? topA.units) === 3, JSON.stringify(topA ?? r.json).slice(0, 200));
r = await api(T.admin, "GET", `/api/reports/product-movement?from=${today}&to=${today}&order=bottom`);
check("Reporte menos vendidos incluye productos con 0", r.status === 200 && r.json.data?.some((x) => Number(x.unitsSold ?? x.units) === 0), JSON.stringify(r.json.data?.[0]));
r = await api(T.admin, "GET", `/api/reports/sales-by-seller?from=${today}&to=${today}`);
const vend = r.json.data?.[0];
check("Reporte por vendedor: 3 ventas del vendedor", r.status === 200 && vend && Number(vend.salesCount ?? vend.count) === 3, JSON.stringify(vend));
r = await api(T.admin, "GET", `/api/reports/roi-by-entry?from=${today}&to=${today}`);
check("Reporte ROI: 2 entradas del periodo", r.status === 200 && r.json.data?.length === 2, JSON.stringify(r.json.data?.[0]).slice(0, 300));

// 7. Kardex
r = await api(T.inv, "GET", `/api/inventory-movements?productId=${A.id}&limit=100`);
check("Kardex de A: 2 ENTRY + 2 EXIT", r.status === 200 && r.json.data?.filter((m) => m.type === "ENTRY").length === 2 && r.json.data?.filter((m) => m.type === "EXIT").length === 2, `${r.json.total}`);
// 8. Kardex como auditoría (S-07): un producto desactivado conserva sus movimientos en la consulta del cliente
await q("update products set status = false where id = $1", [B.id]);
r = await api(T.inv, "GET", `/api/inventory-movements?productId=${B.id}&includeInactiveProducts=true&limit=100`);
check("Kardex muestra movimientos de un producto desactivado (parámetro que envía el cliente)", r.status === 200 && r.json.total >= 2, `${r.json.total}`);
await q("update products set status = true where id = $1", [B.id]);

// 9. Token emitido antes de desactivar al usuario
r = await api(T.admin, "POST", "/api/users", { fullName: "Usuario Temporal QA", username: "qa.temporal", password: "Ayv12345", role: "SELLER" });
check("ADMIN crea usuario temporal", r.status === 201, `${r.status} ${r.text.slice(0, 120)}`);
const tmpTok = await login("qa.temporal");
await api(T.admin, "POST", `/api/users/${r.json.id}/deactivate`);
r = await api(tmpTok, "GET", "/api/auth/me");
check("/api/auth/me con el token de un usuario desactivado → 401", r.status === 401, `${r.status}`);
r = await api(tmpTok, "GET", "/api/customers");
check("Ese token ya no lee datos (403)", r.status === 403, `${r.status}`);

const one = async (sql) => (await q(sql))[0]?.id;
writeFileSync(`${WORK}/ids.json`, JSON.stringify({ A: A.id, B: B.id, cust, company, sale1, sale2, entry1, invoice1: inv1.id, supplier: sup.id, brand: await one("select id from brands limit 1"), user: await one("select id from users where username = 'vendedor'") }));
process.exitCode = summary();
await db.end();
