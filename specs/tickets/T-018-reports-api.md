---
id: T-018
title: API de reportes — productos que más y menos se mueven, ventas por vendedor y ROI por entrada
status: done
phase: 3
depends_on: [T-010, T-011]
parallel_safe: true
touches:
  - apps/api/src/modules/reports/ (nuevo)
  - apps/api/src/app.module.ts
requirements: [RF-11, D-07, BR-RPT-01..03, RNF-3, RNF-4]
---

## Objetivo

Escenario «Generar reporte» (monografía, tabla C4): los tres reportes de RF-11, solo para `ADMIN`.

## Contexto (leer antes)

- Monografía, tabla C4, RF-11
- `specs/spec/03-business-rules.md`, sección Reportes (**normativa**, en especial BR-RPT-03)

## Alcance

**Incluye**
- Módulo `reports` (`reports:read`). Todos los endpoints exigen `from` y `to` (ISO, inclusivos por día completo, zona `America/Managua`).
- `GET /api/reports/product-movement?from&to&order=top|bottom&limit=20` (BR-RPT-01): producto, marca, unidades vendidas, ingreso (sin IVA).
- `GET /api/reports/sales-by-seller?from&to` (BR-RPT-02): vendedor, n.º de ventas, subtotal, descuentos y total.
- `GET /api/reports/roi-by-entry?from&to&productId?` (BR-RPT-03): por entrada, la fecha, el proveedor, el producto o productos, el invertido, el recuperado, el % recuperado, la fecha de recuperación y los días (o «No recuperado»).
- El algoritmo FIFO en una función pura `computeFifoRoi(entries, saleLines)` con tests exhaustivos; el service solo carga los datos y llama a la función.
- Agregaciones en SQL o con `groupBy` de Prisma (no traer todas las ventas a memoria salvo para el FIFO, que trabaja por producto).
- Sin datos → `data: []` (la UI muestra el mensaje).

## Criterios de aceptación

- [ ] Tests de `computeFifoRoi`: una entrada recuperada exactamente; dos entradas con la venta que cruza de una a la otra; una entrada no recuperada (% parcial); venta con descuento (usa el precio neto).
- [ ] Test BR-RPT-01: "bottom" incluye productos activos con 0 ventas.
- [ ] Solo cuentan las ventas `CONFIRMED` + `INVOICED` (test con una pendiente que no debe contar).
- [ ] Un rol no-ADMIN recibe 403.
- [ ] `pnpm run verify` en verde.

## Notas de cierre

**Hecho**
- Módulo nuevo `modules/reports` (`reports:read`, solo ADMIN), registrado en `app.module.ts` (2 líneas). Los tres endpoints exigen `from` y `to` (400 si faltan o no son fechas) y los interpretan con `businessDayRange()` (D-16). Las ventas cuentan solo en `CONFIRMED` + `INVOICED`, fechadas por `confirmedAt`. Respuesta siempre `{ data: [...] }`, `data: []` sin datos. Montos como string con 2 decimales, sin IVA.
- `GET /api/reports/product-movement?from&to&order=top|bottom&limit` (BR-RPT-01): `groupBy` de `SaleItem` por producto (Σ `quantity`, Σ `subtotal` = ingreso neto de descuentos). Filas `{ productId, barcode, productName, brandName, unitsSold, revenue }`. `order` por defecto `top`, `limit` por defecto 20 (máximo 100).
- `GET /api/reports/sales-by-seller?from&to` (BR-RPT-02): `groupBy` de `Sale` por vendedor. Filas `{ sellerId, sellerName, salesCount, subtotal, discountTotal, total }`, del total más alto al más bajo.
- `GET /api/reports/roi-by-entry?from&to&productId?` (BR-RPT-03): filas `{ entryId, entryDate, supplierName, productNames, invested, recovered, recoveredPercent, recoveredAt, daysToRecover }`. `recoveredAt` y `daysToRecover` en `null` = «No recuperado» (el texto lo pone la UI). De la entrada más nueva a la más vieja.
- FIFO en la función pura `computeFifoRoi(entries, saleLines)` (`fifo-roi.ts`). El service solo carga los datos y presenta el resultado:
  - por producto, las ventas (en orden de `confirmedAt`) consumen las líneas de entrada en orden de `entryDate`, sin distinguir bodega;
  - cada unidad atribuye `unitPrice − unitDiscount` de su línea de venta;
  - `recoveredAt` = la venta que lleva lo recuperado a ≥ lo invertido, sumando todas las líneas de la entrada en orden cronológico;
  - los días se cuentan en días de calendario de Nicaragua (`America/Managua`), no en UTC.
- El periodo filtra solo las entradas. El FIFO también lee las entradas anteriores al periodo (se consumen primero) y todas las ventas contadas de esos productos, de cualquier fecha, incluidas las posteriores a `to`. Las entradas posteriores a `to` no se cargan: van después en el orden FIFO y no cambian el resultado.
- No depende de facturas: una venta facturada ya está en `INVOICED`. No hace falta la tabla `invoices` ni el módulo de T-014.

**Archivos principales**: `apps/api/src/modules/reports/{reports.module.ts,reports.controller.ts,reports.service.ts,fifo-roi.ts,dto/report-query.dto.ts,entities/report.entity.ts}`. Tests nuevos: `fifo-roi.spec.ts`, `reports.service.spec.ts` y `reports.controller.spec.ts`. En `apps/api/src/app.module.ts` solo se agregaron 2 líneas.

**Fuera de `touches`**: nada.

**Decisiones menores**
- Agregación con `groupBy` de Prisma, no con SQL crudo: no hay que castear `BigInt` ni `Decimal`. «bottom» carga en memoria el catálogo de productos activos (no las ventas) para incluir los de 0 ventas. Sirve para el tamaño de catálogo de una distribuidora.
- «top» lista solo productos con ventas en el periodo. «bottom» lista los activos (con 0 si no vendieron) más los inactivos que sí vendieron en el periodo. Un inactivo sin ventas no aparece. Empates: por nombre (`es`).
- Vendedores sin ventas en el periodo no aparecen.
- Sin `stripCost`/`canViewCost`: según `02-roles-permissions.md`, `reports:read` es en sí el permiso para ver montos invertidos y ROI, y el guard ya lo exige en cada endpoint. Un segundo chequeo repetiría la misma condición.
- `recoveredPercent` puede pasar de 100 (el precio de venta suele superar el costo). Una entrada con costo 0 cuenta como recuperada en su propia fecha: 0 días, 100 %. Si se vendieran unidades sin entrada que las cubra (BR-INV-01/06 lo impiden), no se atribuyen a nada.
- Sin validación de `from > to`: el rango sale vacío y la respuesta es `data: []`.

**Verificación**
- Tests nuevos: API +33.
  - `computeFifoRoi` (9): los 4 casos del ticket (recuperada exactamente, venta que cruza de una entrada a la siguiente, no recuperada con % parcial, venta con descuento que usa el precio neto), más entrada con varios productos, aislamiento por producto, días en hora de Nicaragua (D-16: 21:00 local del 10/03 = 9 días, en UTC serían 10), unidades sin entrada y costo 0.
  - Service (11): BR-RPT-01 «bottom» incluye productos activos con 0 ventas; «top» ordenado de más a menos; `limit`; solo `CONFIRMED` + `INVOICED` por `confirmedAt` en el rango de Nicaragua (también en ventas por vendedor y en el FIFO); BR-RPT-02; BR-RPT-03 con una entrada anterior al periodo que se consume primero y no se reporta; filtro `productId`; orden; `data: []`.
  - Controller (13): guard real. ADMIN pasa; SELLER, INVENTORY y BILLING → 403 en los 3 endpoints. DTOs: sin `from` o `to`, fecha inválida, `order` inválido y `limit` 0 o 101 → 400.
- Mutaciones: cada una hace fallar al menos un test: `≥` → `>`, precio bruto en vez de neto, días en UTC, FIFO sin ordenar por `entryDate`, contar `PENDING_AUTHORIZATION`, «bottom» sin los activos de 0 ventas, ROI sin filtrar el periodo, «top» ascendente.
- **Postgres 17.5 real, local y desechable** (binarios de `embedded-postgres` dentro del worktree, con guarda de `127.0.0.1:54331` en el script; sin `.env` y sin `prisma:seed`). Se aplicó `migrate deploy` y datos propios. La API compilada pasó 9/9 comprobaciones por HTTP con login real:
  - top marzo: Refrigeradora 7 / C$1050.00, Cocina 2 / C$700.00, producto inactivo vendido 1. No cuentan la venta pendiente, la del 02/04 ni la del 28/02 a las 23:00 local (05:00 UTC del 01/03). Sí cuenta la del 31/03 a las 21:00 local (03:00 UTC del 01/04);
  - bottom: Abanico (activo, 0) primero; el inactivo sin ventas no aparece; `limit=2`;
  - por vendedor: Ana 2 ventas / 1150.00, Luis 1 / 800.00 − 100.00 = 700.00;
  - ROI: la entrada del 05/03 se recupera con la venta del 31/03 (26 días, 122.73 %) después de que la del 20/02 se consumió primero; la del 20/03 da 0 % y «No recuperado»; la del 20/02 no aparece; con `productId` solo la línea de refrigeradoras (500.00 → 650.00, 28 días);
  - periodo vacío → `data: []` en los 3; SELLER → 403 en los 3; sin `to` → 400.
  - Tiempos de 8 a 33 ms con un dataset mínimo: confirma que no hay consultas raras, no es una prueba de carga para RNF-3.
- La base, la API y los archivos temporales ya se borraron.
- `pnpm run verify` en verde: API 279 tests y cliente 70.

**Pendientes**
- T-019: contrato de arriba. «Sin datos en el periodo seleccionado» cuando `data` viene vacío; «No recuperado» cuando `recoveredAt` es `null`. `entryDate` y `recoveredAt` llegan en ISO (instante UTC); mostrarlos en hora local.
- T-020: documentar los 3 endpoints.
- RNF-3 con volumen real sin medir. El ROI sin `productId` lee todas las líneas de venta contadas de los productos de las entradas del periodo, de cualquier fecha. Si el historial crece mucho, se puede acotar a las ventas que alcanzan a consumir hasta la última entrada del periodo.
- Sin migraciones ni comandos de base pendientes.

**PREGUNTA 1** (implementé la opción A): ¿qué hace `productId` en el ROI cuando la entrada trae varios productos?
- A (implementada, recomendada): cada entrada se reporta solo con las líneas de ese producto (invertido y recuperado de ese producto). Responde «¿cuánto he recuperado de lo que invertí en refrigeradoras?».
- B: se reportan las entradas completas que contienen ese producto, con todas sus líneas. El filtro solo elige qué entradas salen.
