-- Volume for RNF-3 on the local QA DB: ~1000 products, 200 customers, 1000 entries, 5000 sales (10000 lines), ~3000 invoices.
BEGIN;
INSERT INTO products (id, barcode, name, brand_id, features, cost, price, warranty_months, low_stock_threshold, status, created_at, updated_at)
SELECT 'perf-p-' || i, 'PERF' || lpad(i::text, 9, '0'),
  (ARRAY['Refrigeradora','Lavadora','Cocina','Microondas','Licuadora','Televisor','Abanico','Plancha','Freidora','Aire acondicionado'])[1 + i % 10] || ' modelo ' || i,
  (SELECT id FROM brands ORDER BY id OFFSET (i % 5) LIMIT 1), 'Producto de volumen', (100 + i % 900)::numeric, (500 + (i * 37) % 29500)::numeric, 12, (i % 7), true, now(), now()
FROM generate_series(1, 990) i;
INSERT INTO stocks (id, product_id, warehouse_id, quantity, updated_at)
SELECT 'perf-s-' || i || '-' || w, 'perf-p-' || i, 'warehouse-' || w, 1000 + i % 50, now() FROM generate_series(1, 990) i, generate_series(1, 2) w;
INSERT INTO customers (id, type, name, id_card, phone, address, is_active, created_at, updated_at)
SELECT 'perf-c-' || i, 'INDIVIDUAL', 'Cliente volumen ' || i, lpad(i::text, 3, '0') || '-010190-' || lpad(i::text, 4, '0') || 'A', '8888-' || lpad(i::text, 4, '0'), 'Managua', true, now(), now()
FROM generate_series(1, 200) i;
INSERT INTO inventory_entries (id, supplier_id, warehouse_id, entry_date, created_by_id, created_at)
SELECT 'perf-e-' || i, (SELECT id FROM suppliers ORDER BY id LIMIT 1), 'warehouse-' || (1 + i % 2), now() - (i % 365) * interval '1 day', (SELECT id FROM users WHERE username = 'inventario'), now()
FROM generate_series(1, 990) i;
INSERT INTO inventory_entry_items (id, entry_id, product_id, quantity, unit_cost)
SELECT 'perf-ei-' || i, 'perf-e-' || i, 'perf-p-' || i, 50, (100 + i % 900)::numeric FROM generate_series(1, 990) i;
INSERT INTO sales (id, customer_id, seller_id, status, subtotal, discount_total, total, confirmed_at, authorized_by_id, created_at, updated_at)
SELECT 'perf-sale-' || i, 'perf-c-' || (1 + i % 200), (SELECT id FROM users WHERE username = 'vendedor'),
  (CASE WHEN i % 5 < 3 THEN 'INVOICED' ELSE 'CONFIRMED' END)::"SaleStatus", 0, 0, 0,
  now() - (i % 365) * interval '1 day' - (i % 24) * interval '1 hour', NULL, now() - (i % 365) * interval '1 day', now()
FROM generate_series(1, 5000) i;
INSERT INTO sale_items (id, sale_id, product_id, warehouse_id, quantity, unit_price, unit_discount, subtotal, warranty_months)
SELECT 'perf-si-' || i || '-' || k, 'perf-sale-' || i, 'perf-p-' || (1 + (i * 7 + k * 13) % 990), 'warehouse-' || k, 1 + (i + k) % 3, p.price, 0, p.price * (1 + (i + k) % 3), 12
FROM generate_series(1, 5000) i, generate_series(1, 2) k JOIN LATERAL (SELECT price FROM products WHERE id = 'perf-p-' || (1 + (i * 7 + k * 13) % 990)) p ON true;
UPDATE sales s SET subtotal = x.t, total = x.t FROM (SELECT sale_id, sum(subtotal) t FROM sale_items WHERE sale_id LIKE 'perf-%' GROUP BY sale_id) x WHERE s.id = x.sale_id;
INSERT INTO inventory_movements (id, product_id, warehouse_id, type, quantity, previous_quantity, new_quantity, reference_type, reference_id, user_id, created_at)
SELECT 'perf-m-' || si.id, si.product_id, si.warehouse_id, 'EXIT', si.quantity, 2000, 2000 - si.quantity, 'SALE', si.sale_id, s.seller_id, s.confirmed_at
FROM sale_items si JOIN sales s ON s.id = si.sale_id WHERE si.id LIKE 'perf-%';
WITH base AS (SELECT last_value FROM document_sequences WHERE key = 'INVOICE'),
inv AS (SELECT s.*, row_number() OVER (ORDER BY s.confirmed_at, s.id) rn FROM sales s WHERE s.id LIKE 'perf-%' AND s.status = 'INVOICED')
INSERT INTO invoices (id, number, sale_id, issued_by_id, issued_at, customer_type, customer_name, customer_id_card, customer_phone, customer_address, subtotal, tax_rate, tax, total)
SELECT 'perf-i-' || inv.id, (SELECT last_value FROM base) + inv.rn, inv.id, (SELECT id FROM users WHERE username = 'facturador'), inv.confirmed_at,
  'INDIVIDUAL', c.name, c.id_card, c.phone, c.address, inv.total, 0.15, round(inv.total * 0.15, 2), inv.total + round(inv.total * 0.15, 2)
FROM inv JOIN customers c ON c.id = inv.customer_id;
UPDATE document_sequences SET last_value = (SELECT max(number) FROM invoices) WHERE key = 'INVOICE';
COMMIT;
ANALYZE;
SELECT (SELECT count(*) FROM products) products, (SELECT count(*) FROM sales) sales, (SELECT count(*) FROM sale_items) items, (SELECT count(*) FROM invoices) invoices, (SELECT count(*) FROM inventory_movements) movements, (SELECT last_value FROM document_sequences) seq;
