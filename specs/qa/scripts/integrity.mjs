// RNF-6: force a failure in the middle of a sale, an authorization, an invoice and an entry; nothing partial may remain.
// Also: concurrent duplicate inserts answer 409, never 500.
import { api, check, login, q, summary, db } from "./lib.mjs";
const T = { admin: await login("admin"), seller: await login("vendedor"), inv: await login("inventario"), bill: await login("facturador") };
const prods = (await q("select id, name from products where status order by id")).map((p) => p.id);
const sup = (await q("select id from suppliers where status limit 1"))[0].id;
const [P1, P2] = [prods[0], prods[prods.length - 1]]; // P2 sorts last: its movement is written after P1's
await api(T.inv, "POST", "/api/inventory-entries", { supplierId: sup, warehouseId: "warehouse-1", items: [{ productId: P1, quantity: 20, unitCost: 10 }, { productId: P2, quantity: 20, unitCost: 10 }] });
const cust = (await q("select id from customers where type='INDIVIDUAL' limit 1"))[0].id;
const snap = async () => (await q(`select (select count(*) from sales)::int sales, (select count(*) from sale_items)::int items, (select count(*) from inventory_movements)::int mv,
  (select count(*) from invoices)::int inv, (select last_value from document_sequences where key='INVOICE') seq, (select count(*) from inventory_entries)::int entries,
  (select string_agg(quantity::text, ',' order by product_id, warehouse_id) from stocks) stock, (select string_agg(cost::text, ',' order by id) from products) costs`))[0];
await q(`create or replace function qa_fail() returns trigger language plpgsql as $$ begin raise exception 'QA forced failure'; end $$`);

// 1. Sale: the movement of the second line fails after line 1 already took stock and wrote its movement.
await q(`create trigger qa_fail_mv before insert on inventory_movements for each row when (new.product_id = '${P2}' and new.type = 'EXIT') execute function qa_fail()`);
let before = await snap();
let r = await api(T.seller, "POST", "/api/sales", { customerId: cust, items: [{ productId: P1, warehouseId: "warehouse-1", quantity: 2 }, { productId: P2, warehouseId: "warehouse-1", quantity: 3 }] });
let after = await snap();
check("Venta con fallo a mitad → 500", r.status === 500, `${r.status}`);
check("Venta: sin venta, líneas, movimientos ni stock parcial", JSON.stringify(before) === JSON.stringify(after), JSON.stringify({ before, after }));
check("500 en producción sin detalle interno", !/QA forced|trigger|SQL/i.test(r.text), r.json.message);

// 2. Authorization of a pending sale fails mid-way: sale stays PENDING, stock untouched.
await q("drop trigger qa_fail_mv on inventory_movements");
r = await api(T.seller, "POST", "/api/sales", { customerId: cust, items: [{ productId: P1, warehouseId: "warehouse-1", quantity: 1, unitDiscount: 5 }, { productId: P2, warehouseId: "warehouse-1", quantity: 1, unitDiscount: 150 }] });
const pending = r.json.id;
check("Venta con descuento 150 queda pendiente", r.json.status === "PENDING_AUTHORIZATION");
await q(`create trigger qa_fail_mv before insert on inventory_movements for each row when (new.product_id = '${P2}' and new.type = 'EXIT') execute function qa_fail()`);
before = await snap();
r = await api(T.admin, "POST", `/api/sales/${pending}/authorize`);
after = await snap();
const st = (await q("select status, confirmed_at, authorized_by_id from sales where id=$1", [pending]))[0];
check("Autorización con fallo a mitad → 500", r.status === 500, `${r.status}`);
check("Autorización: venta sigue PENDING sin confirmedAt ni autorizador; stock y movimientos intactos", st.status === "PENDING_AUTHORIZATION" && !st.confirmed_at && !st.authorized_by_id && JSON.stringify(before) === JSON.stringify(after), JSON.stringify(st));
await q("drop trigger qa_fail_mv on inventory_movements");
r = await api(T.admin, "POST", `/api/sales/${pending}/authorize`);
check("Sin el fallo, la misma autorización confirma", r.json.status === "CONFIRMED", `${r.status}`);

// 3. Invoice fails after the sequence UPDATE: no number consumed, sale stays CONFIRMED.
await q(`create trigger qa_fail_inv before insert on invoices for each row when (new.sale_id = '${pending}') execute function qa_fail()`);
before = await snap();
r = await api(T.bill, "POST", "/api/invoices", { saleId: pending });
after = await snap();
check("Factura con fallo después del UPDATE de la secuencia → 500", r.status === 500, `${r.status}`);
check("Factura: last_value sin cambio, sin factura, venta CONFIRMED", JSON.stringify(before) === JSON.stringify(after) && (await q("select status from sales where id=$1", [pending]))[0].status === "CONFIRMED", JSON.stringify({ seq: [before.seq, after.seq] }));
await q("drop trigger qa_fail_inv on invoices");
r = await api(T.bill, "POST", "/api/invoices", { saleId: pending });
check("BR-FAC-02: la siguiente factura toma el número siguiente sin hueco", r.status === 201 && r.json.number === before.seq + 1, `${r.json.number} vs ${before.seq + 1}`);

// 4. Inventory entry fails on line 2: no entry, stock and Product.cost unchanged.
await q(`create trigger qa_fail_mv before insert on inventory_movements for each row when (new.product_id = '${P2}' and new.type = 'ENTRY') execute function qa_fail()`);
before = await snap();
r = await api(T.inv, "POST", "/api/inventory-entries", { supplierId: sup, warehouseId: "warehouse-2", items: [{ productId: P1, quantity: 4, unitCost: 99 }, { productId: P2, quantity: 4, unitCost: 99 }] });
after = await snap();
check("Entrada con fallo en la línea 2 → 500", r.status === 500, `${r.status}`);
check("Entrada: sin entrada, stock ni costo de referencia parciales", JSON.stringify(before) === JSON.stringify(after));
await q("drop trigger qa_fail_mv on inventory_movements");
await q("drop function qa_fail()");

// 5. Concurrent duplicates: unique index → 409, never 500.
const ruc = `J03100${String(Date.now()).slice(-8)}`;
let rs = await Promise.all(Array.from({ length: 10 }, (_, i) => api(T.inv, "POST", "/api/suppliers", { name: `Proveedor carrera ${ruc}`, ruc, phone: "2222-0000" })));
const codes = (xs) => xs.map((x) => x.status).sort().join(",");
check("10 altas simultáneas del mismo proveedor → 1×201 y 9×409", rs.filter((x) => x.status === 201).length === 1 && rs.filter((x) => x.status === 409).length === 9, codes(rs));
const brand = (await q("select id from brands limit 1"))[0].id;
const barcode = `QA${Date.now()}`;
rs = await Promise.all(Array.from({ length: 10 }, (_, i) => api(T.inv, "POST", "/api/products", { barcode, name: `Producto carrera ${i}`, cost: 10, price: 20, warrantyMonths: 0, brandMode: "existing", brandId: brand, images: [{ url: "https://utfs.io/f/qa.png" }] })));
check("10 altas simultáneas con el mismo código de barras → 1×201 y 9×409", rs.filter((x) => x.status === 201).length === 1 && rs.filter((x) => x.status === 409).length === 9, codes(rs));
const bname = `Marca carrera ${Date.now()}`;
rs = await Promise.all(Array.from({ length: 10 }, () => api(T.inv, "POST", "/api/brands", { name: bname })));
check("10 altas simultáneas de la misma marca → 1×201 y 9×409", rs.filter((x) => x.status === 201).length === 1 && rs.filter((x) => x.status === 409).length === 9, codes(rs));
check("Ningún stock negativo", (await q("select count(*)::int c from stocks where quantity < 0"))[0].c === 0);
process.exitCode = summary();
await db.end();
