---
id: T-011
title: API de ventas — registrar, reglas de descuento y descuento de inventario
status: done
phase: 2
depends_on: [T-006, T-009, T-010]
parallel_safe: true
touches:
  - apps/api/src/modules/sales/ (nuevo)
  - apps/api/src/app.module.ts
requirements: [RF-7, RF-8, RNF-6, BR-SAL-01..10, BR-INV-02, BR-INV-03]
---

## Objetivo

El núcleo transaccional del sistema: registrar ventas que validan existencias, aplican las reglas de descuento y descuentan el inventario de forma atómica.

## Contexto (leer antes)

- Monografía, tabla 9 (escenarios «Registrar venta» y «Consultar venta»), figura 25, política de precios y descuentos (7.4)
- `specs/spec/03-business-rules.md`, sección Ventas (**normativa**)
- `specs/spec/00-overview.md` (D-05, D-06, S-01, S-04, S-05)

## Alcance

**Incluye**
- Módulo `sales` nuevo (controller, service, DTOs, entities).
- `POST /api/sales` (`sales:create`): `{ customerId, shippingAddress?, items: [{ productId, warehouseId, quantity, unitDiscount }] }`.
  - Valida BR-SAL-02 y BR-SAL-05, calcula los totales con BR-SAL-04 y copia `unitPrice` y `warrantyMonths` del producto.
  - Evalúa BR-SAL-03. Si no requiere autorización, o si el usuario es `ADMIN` (S-04), confirma: en **una transacción** pasa a `CONFIRMED`, fija `confirmedAt` (y `authorizedById` si es admin), descuenta `Stock` por línea con actualización condicional (`quantity >= n`; si afecta 0 filas → 409 "Existencias insuficientes de <producto> en <bodega>") y escribe un `InventoryMovement` `EXIT` por línea.
  - Si requiere autorización: guarda la venta en `PENDING_AUTHORIZATION` **sin** tocar el inventario.
  - La respuesta indica el estado resultante y, si queda pendiente, el motivo (las líneas que dispararon la regla).
- La lógica de confirmación (descontar stock + movimientos + cambio de estado) va en un método reutilizable `confirmSale(tx, sale, actor)`, que también usará T-012 al aprobar.
- `PUT /api/sales/:id` (solo `IN_PROGRESS`, su vendedor o ADMIN): reemplaza las líneas o el cliente y reevalúa (BR-SAL-06, BR-SAL-08). Es el "reenviar" tras un rechazo.
- `GET /api/sales` (paginado; filtros: cliente, vendedor, `from`/`to`, estado). `SELLER` solo ve las suyas (BR-SAL-10). `GET /api/sales/:id` con líneas, cliente, vendedor, quién autorizó y el motivo de rechazo.
- Sin endpoints de borrar ni anular.
- La lógica pura de cálculo (totales y "¿requiere autorización?") en funciones puras con tests exhaustivos.

**Fuera de alcance**
- Aprobar y rechazar (T-012). UI (T-013). Facturar (T-014).

## Criterios de aceptación

- [ ] Tests de funciones puras, uno por caso de BR-SAL-03: descuento 100 en 1 unidad (no requiere), 100.01 (requiere), 3 unidades con descuento 1 (requiere), 3 unidades sin descuento (no requiere), 2 unidades con descuento 100 (no requiere).
- [ ] Test BR-SAL-04: totales con decimales redondean bien.
- [ ] Test de service: una venta confirmada descuenta el stock de la bodega correcta y crea movimientos `EXIT`; si una línea no tiene existencias, no cambia ningún stock (rollback).
- [ ] Test: una venta pendiente no toca `Stock`.
- [ ] Test: un `SELLER` no puede leer la venta de otro (404 o 403).
- [ ] `pnpm run verify` en verde.

## Notas de cierre

**Hecho**
- Módulo nuevo `modules/sales` (controller, service, DTOs, entities, interfaces) registrado en `app.module.ts`. Copia el patrón de `inventory-entries`.
- Reglas puras en `sale-rules.ts`, con `Prisma.Decimal`:
  - `authorizationReason(line)` (BR-SAL-03) devuelve `"DISCOUNT_OVER_LIMIT"` (descuento > C$100 por unidad), `"WHOLESALE_DISCOUNT"` (3 o más unidades con cualquier descuento, D-06) o `null`.
  - `requiresAuthorization(lines)`.
  - `saleTotals(lines)` (BR-SAL-04): redondeo half-up a 2 decimales, sin IVA.
- `POST /api/sales` (`sales:create`), todo en una `$transaction`:
  - `prepare()` valida BR-SAL-05: cliente activo, productos activos, bodega existente y existencias suficientes en esa bodega (una fila `Stock` que falta cuenta como 0). También valida BR-SAL-02 (`unitDiscount ≤ unitPrice`; `≥ 0` lo valida el DTO).
  - Copia `unitPrice` y `warrantyMonths` del producto (BR-SAL-01) y calcula los totales.
  - Crea la venta en `PENDING_AUTHORIZATION` y la confirma en la misma transacción si no requiere autorización o si el actor tiene `sales:authorize` (S-04).
- `confirmSale(tx, { id, items }, actor)` es el método reutilizable para T-012:
  1. Pasa la venta de `PENDING_AUTHORIZATION` a `CONFIRMED` con un `updateMany` condicionado al estado. Si no afecta filas → 409 «La venta ya no está pendiente de autorización.». Así dos aprobaciones simultáneas confirman una sola vez.
  2. Fija `confirmedAt`. Si el actor tiene `sales:authorize`, fija también `authorizedById` y `authorizedAt`.
  3. Por línea, descuenta con `stock.updateManyAndReturn({ where: { …, quantity: { gte: n } }, data: { decrement: n } })` (BR-INV-03). Si no afecta filas → 409 «Existencias insuficientes de <producto> en <bodega>.» y se revierte todo.
  4. Escribe un `InventoryMovement` `EXIT` con `previous/new` que salen del mismo `UPDATE … RETURNING` (BR-INV-02).
  5. Las líneas se procesan ordenadas por `productId:warehouseId`. Con un solo orden de bloqueo, dos ventas que comparten filas no se bloquean mutuamente (deadlock).
- `PUT /api/sales/:id` (`sales:create`): el cuerpo es el mismo que en el POST y reemplaza cliente, dirección y líneas. Solo funciona en `IN_PROGRESS` (si no → 409) y solo para su vendedor o ADMIN (otro vendedor → 404). Vuelve a leer precios, valida, borra `rejectionReason`, pasa la venta a `PENDING_AUTHORIZATION` con un `updateMany` condicionado a `IN_PROGRESS` y reevalúa con la misma lógica que el POST (BR-SAL-06, BR-SAL-08).
- `GET /api/sales` (`sales:read-own`):
  - Paginado: 10 por defecto, 100 como máximo; un `limit` mayor da 400.
  - Filtros: `customerId`, `sellerId`, `status`, `from` y `to`. Las fechas filtran por `createdAt` en días UTC, como en las entradas de T-010.
  - Sin `sales:read-all`, `sellerId` siempre es el propio usuario (BR-SAL-10).
- `GET /api/sales/:id`: trae las líneas, el cliente, el vendedor, quién autorizó (`authorizedByName`) y el motivo de rechazo. Un SELLER que pide la venta de otro recibe 404.
- Respuesta de POST, PUT y detalle: `status`, montos como string con 2 decimales y, en cada línea, `authorizationReason`. Es el «motivo» cuando la venta queda pendiente y sirve también para la cola de T-012.
- No hay endpoints de borrar ni anular.

**Archivos principales**: `apps/api/src/modules/sales/{sales.module.ts,sales.controller.ts,sales.service.ts,sale-rules.ts,dto/create-sale.dto.ts,dto/list-sales.dto.ts,dto/index.ts,entities/sale.entity.ts,interfaces/sale-filters.interface.ts}`. Tests nuevos: `sale-rules.spec.ts`, `sales.service.spec.ts` y `sales.controller.spec.ts`. En `apps/api/src/app.module.ts` solo se agregaron 2 líneas.

**Fuera de `touches`, mínimo**
- `modules/inventory-entries/inventory-entries.service.spec.ts`: el test de BR-INV-01 ya permitía `modules/sales/`, pero su expresión regular no detectaba `updateManyAndReturn` ni `createManyAndReturn`. Ventas usa `updateManyAndReturn`, y otro módulo podría escribir en `Stock` con esos métodos sin que el test fallara. Se agregaron los dos nombres y una aserción.

**Decisiones menores**
- Un mismo producto con la misma bodega en dos líneas → 400 (como en T-010). El mismo producto desde dos bodegas sí se permite (ver PREGUNTA 1).
- `authorizedById` queda con el ADMIN en toda venta que él confirma, lleve descuento o no. Es lo que dice el ticket («y `authorizedById` si es admin»). En T-012, el que aprueba queda como autorizador desde `confirmSale`; no hay que fijarlo aparte.
- Al reenviar se usa el precio vigente del producto (BR-SAL-01) y se borra el motivo de rechazo anterior.
- `shippingAddress` se guarda recortada o `null`. La API no la rellena con la dirección del cliente: la UI la precarga (BR-SAL-09, T-013).
- `unitDiscount` es opcional en cada línea; si no viene, vale 0.
- `SalesService` no se exporta: T-012 trabaja dentro del mismo módulo.

**Verificación**
- Tests nuevos: API +40.
  - Reglas puras: los 5 casos de BR-SAL-03 del ticket, más «una línea basta».
  - BR-SAL-04: 3 × 19.99 y 7 × (1234.57 − 99.99) dan los centavos exactos, y la suma de las líneas da el total. Half-up: 10.005 → 10.01 y 0.125 → 0.13.
  - Service: venta confirmada (stock de la bodega correcta, `EXIT` 5→3 y 1→0); falta de stock al confirmar → 409 sin escrituras fuera de la transacción; BR-SAL-05 al registrar; venta pendiente sin tocar `Stock`; S-04; BR-SAL-02; cliente o producto inactivo y bodega inexistente; producto repetido; `confirmSale` con una venta que ya no está pendiente → 409; orden de bloqueo; PUT (confirma, vuelve a la cola, solo `IN_PROGRESS`, otro vendedor 404, carrera → 409); BR-SAL-10 en el detalle y en el listado; filtros del ADMIN.
  - Controller: guard real (ADMIN y SELLER pasan; INVENTORY y BILLING → 403 en los 4 endpoints) y DTOs (cantidad 0, descuento negativo o con 3 decimales, sin cliente ni líneas, `unitPrice` enviado → 400, estado inválido, `limit` > 100).
- Mutaciones: cada una de estas hace fallar al menos un test: `>` → `>=` en el límite, `>= 3` → `> 3`, `HALF_UP` → `HALF_EVEN`, quitar `quantity: { gte }`, ignorar el «sin stock», `previousQuantity` mal calculado, saltarse la autorización, quitar el orden de bloqueo, que un SELLER vea ventas ajenas, que el listado de un SELLER use el `sellerId` de la query.
- **Postgres 17.5 real, local y desechable** (binarios de `embedded-postgres` en el scratchpad, con varios backends, no PGlite; `DATABASE_URL` por variable, con guarda de `127.0.0.1:54329` en los scripts). Se aplicó `migrate deploy` y datos propios; no se corrió `prisma:seed`. La API compilada pasó 33/33 comprobaciones por HTTP:
  - venta normal → 201 `CONFIRMED`, stock descontado solo en Bodega 2 y movimientos `EXIT` 10→8 y 100→99;
  - descuento de 150 → `PENDING_AUTHORIZATION` con `DISCOUNT_OVER_LIMIT`, sin tocar stock ni escribir movimientos; 3 unidades con C$1 → `WHOLESALE_DISCOUNT`;
  - venta del ADMIN con descuento de 150 → confirmada y con él como autorizador;
  - 400 para cliente inactivo, descuento mayor al precio y cantidad 0 o `unitPrice` enviado; 409 «Existencias insuficientes de Refrigeradora en Bodega 1.» sin fila `Stock`; BILLING → 403;
  - otro vendedor → 404 en GET y en PUT; el listado del vendedor ignora `sellerId`;
  - **concurrencia**: 20 POST simultáneos por 5 unidades, cada uno con otra línea de 2 unidades y la mitad con las líneas en orden inverso → exactamente 5 × 201 y 15 × 409, sin 500 ni deadlocks (revisados los logs de la API y de Postgres). El stock termina en 0, la otra línea baja exactamente 10, solo existen las 5 ventas ganadoras y los movimientos van encadenados 5→4→3→2→1→0;
  - PUT sobre una venta `CONFIRMED` → 409; dos reenvíos simultáneos de una venta `IN_PROGRESS` (el rechazo se simuló con SQL en la base local) → un 200 `CONFIRMED` y un 409. El stock se descontó una vez y se borró el motivo;
  - contrato de T-012: dos `confirmSale` simultáneos → uno pasa y el otro da 409, con el stock descontado una sola vez; aprobar cuando ya no hay existencias → 409 y la venta sigue `PENDING_AUTHORIZATION` sin `confirmedAt` (BR-SAL-07);
  - ninguna fila `Stock` quedó negativa.
- Carrera **dentro** de `confirmSale`, sin la validación previa (prueba el rollback parcial de verdad): 10 ventas pendientes `[Refrigeradora × 1, Licuadora × 2]` aprobadas a la vez con 3 refrigeradoras → 3 confirmadas y 7 siguen pendientes. Las licuadoras bajaron exactamente 6: las 7 perdedoras ya habían descontado sus licuadoras antes de fallar y Postgres lo revirtió. Hubo 6 movimientos nuevos. Se corrió dos veces.
- Los scripts quedaron en el scratchpad de la sesión (`pg/seed.mjs`, `pg/live.mjs`, `pg/race.mjs`), fuera del repo. La base y la API locales ya están detenidas y los datos, borrados.
- `pnpm run verify` en verde: API 240 tests y cliente 70.

**Pendientes**
- T-012:
  - Llamar a `confirmSale(tx, { id, items }, actor)` con las `SaleItem` guardadas. Ya hace la transición condicionada y da 409 si la venta no está pendiente o no hay existencias.
  - Declarar `GET /sales/pending-authorization` **antes** de `GET /sales/:id` en el controller.
  - El rechazo debe pasar la venta a `IN_PROGRESS` con `updateMany` condicionado a `PENDING_AUTHORIZATION`.
- T-013:
  - Después de confirmar una venta, invalidar `["inventory-stock"]` y `["alerts"]`.
  - `sale-rules.ts` depende de `Prisma.Decimal`. Para usar la misma regla en el cliente, copiarla con centavos enteros o moverla a un paquete compartido, como dice ese ticket.
- T-020: documentar los 4 endpoints y `authorizationReason`.
- Las entradas (T-010) hacen el upsert de `Stock` en el orden en que llegan las líneas, no ordenadas. Si una entrada y una venta tocan las mismas dos filas en orden opuesto a la vez, Postgres aborta una de las dos (500). Es poco probable. Se arregla ordenando las líneas también en T-010.
- Sin migraciones ni comandos de base pendientes.

**PREGUNTA 1** (implementé la opción A, la que dice la spec): la regla de mayoreo (BR-SAL-03, D-06) se evalúa **por línea**. Una venta de 3 refrigeradoras con descuento repartida en 2 líneas (2 de Bodega 1 y 1 de Bodega 2) no requiere autorización. El mismo producto con la misma bodega en dos líneas ya se rechaza.
- A (implementada): por línea, tal como está escrita la regla.
- B (recomendada): para el mayoreo, sumar las unidades de un mismo producto con descuento en todas sus líneas. El límite de C$100 por unidad sigue por línea. Es un cambio de pocas líneas en `sale-rules.ts` más sus tests.
- C: no permitir el mismo producto en dos líneas; quien vende elige una sola bodega por producto.

**PREGUNTA 2** (implementé la opción A, que es la convención de T-010): los filtros `from` y `to` del listado de ventas usan días UTC. Las ventas guardan la hora real. En Nicaragua (UTC−6, sin horario de verano) una venta hecha después de las 18:00 cae en el día siguiente al filtrar. Esto importa sobre todo para los reportes de T-018.
- A (implementada): días UTC, igual que en entradas.
- B (recomendada): interpretar las fechas en la hora de Nicaragua (`-06:00`) en ventas, reportes y movimientos. Las entradas guardadas a las 12:00 locales no cambian de día con este criterio.
- C: que el cliente mande instantes ISO con zona y la API los use tal cual.
