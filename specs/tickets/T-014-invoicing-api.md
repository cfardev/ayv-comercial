---
id: T-014
title: API de facturación — numeración correlativa, IVA y sin anulación
status: done
phase: 2
depends_on: [T-011]
parallel_safe: true
touches:
  - apps/api/src/modules/invoices/ (nuevo)
  - apps/api/src/app.module.ts
requirements: [RF-9, RNF-6, D-04, D-10, BR-FAC-01..07]
---

## Objetivo

Caso de uso «Gestionar factura» (monografía, tabla 10): emitir la factura de una venta confirmada, con un número correlativo sin huecos.

## Contexto (leer antes)

- Monografía, tabla 10, proceso 7.6.3, política de facturación (7.4)
- `specs/spec/03-business-rules.md`, sección Facturación (**normativa**)
- `specs/spec/01-domain-model.md` (`Invoice`, `DocumentSequence`)

## Alcance

**Incluye**
- Módulo `invoices` nuevo.
- `GET /api/invoices/pending` (`invoices:create`): ventas `CONFIRMED` sin factura, paginadas, con búsqueda por cliente o vendedor.
- `POST /api/invoices` `{ saleId }`: en **una transacción interactiva**:
  1. Cambio condicional de la venta `CONFIRMED → INVOICED` (si afecta 0 filas → 409 "La venta no existe o ya fue facturada").
  2. Validar BR-FAC-03 (empresa sin RUC → 422).
  3. `UPDATE document_sequences SET last_value = last_value + 1 WHERE key = 'INVOICE' RETURNING last_value` (raw SQL con `tx.$queryRaw`).
  4. Crear `Invoice` con la copia del cliente y los montos de BR-FAC-04.
- `GET /api/invoices` (paginado; filtros: número, cliente, `from`/`to`) y `GET /api/invoices/:id` con todo lo que muestra BR-FAC-07 (líneas desde `SaleItem`, vendedor, quién emitió).
- `number` formateado (`000001`) como campo derivado en la respuesta (`displayNumber`).
- Sin endpoints de editar ni anular.

## Criterios de aceptación

- [ ] Test: dos facturas seguidas reciben 1 y 2.
- [ ] Test: si la emisión falla después de incrementar el contador (p. ej. falta el RUC), el contador no avanza (la siguiente factura válida recibe el número esperado).
- [ ] Test: facturar una venta ya facturada o pendiente → 409.
- [ ] Test BR-FAC-04: IVA y total con decimales.
- [ ] `SELLER` e `INVENTORY` reciben 403.
- [ ] `pnpm run verify` en verde.

## Notas de cierre

**Hecho**
- Módulo nuevo `modules/invoices` (controller, service, DTOs, entities, interfaces), registrado en `app.module.ts` con 2 líneas. Copia el patrón de `sales`. No toca el módulo de ventas: lee y actualiza `Sale` con Prisma desde su propio service.
- Reglas puras en `invoice-rules.ts`:
  - `invoiceAmounts(saleTotal)` (BR-FAC-04): `taxRate = 0.15`, IVA redondeado half-up a 2 decimales con `Prisma.Decimal`, `total = subtotal + IVA`.
  - `displayNumber(n)` (D-10): 6 dígitos, sin recortar a partir de 1 000 000.
- `POST /api/invoices` `{ saleId }` (`invoices:create`), en una transacción interactiva y en el orden del ticket:
  1. `updateMany` condicionado `CONFIRMED → INVOICED`. Si no afecta filas → 409.
  2. BR-FAC-03: empresa con RUC vacío o solo espacios → 422 «Datos del cliente incompletos: falta el RUC.».
  3. `UPDATE document_sequences … RETURNING last_value` con `tx.$queryRaw`. Si falta la fila `INVOICE`, lanza un error explícito (500) y se revierte todo.
  4. Crea la `Invoice` con la copia congelada del cliente (BR-FAC-05) y los montos de BR-FAC-04. La respuesta es el detalle completo.
  - El contador se incrementa al final, así que su bloqueo de fila dura lo menos posible. Todas las emisiones bloquean primero su venta y después la secuencia, en ese orden, así que no hay deadlocks.
- `GET /api/invoices/pending` (`invoices:create`): ventas `CONFIRMED`, paginadas, las más antiguas primero. `search` busca en el nombre del cliente y del vendedor. Cada fila trae los datos actuales del cliente, las líneas y la factura que saldría (subtotal, IVA, total). El Facturador no tiene `sales:read-own`, así que T-015 arma la pantalla «Generar factura» con esta respuesta, sin llamar a ventas.
- `GET /api/invoices` (`invoices:read`): paginado, el número más alto primero. Filtros:
  - `number`: acepta `12` o `000012`.
  - `customer`: busca en el nombre, el RUC y la cédula congelados en la factura.
  - `from` y `to`: filtran por `issuedAt` con `businessDayRange()` (D-16).
- `GET /api/invoices/:id` (`invoices:read`): todo lo que pide BR-FAC-07. Número, `displayNumber`, fecha, cliente congelado, líneas desde `SaleItem` (producto, código, cantidad, precio, descuento, subtotal y garantía), subtotal, `taxRate`, IVA, total, vendedor y quién emitió.
- Sin endpoints para editar ni anular: PUT, PATCH y DELETE dan 404 (BR-FAC-06).

**Archivos**: `apps/api/src/modules/invoices/{invoices.module.ts,invoices.controller.ts,invoices.service.ts,invoice-rules.ts,dto/{create-invoice.dto.ts,list-invoices.dto.ts,index.ts},entities/invoice.entity.ts,interfaces/paginated-result.interface.ts}`. Tests: `invoice-rules.spec.ts`, `invoices.service.spec.ts`, `invoices.controller.spec.ts`. En `apps/api/src/app.module.ts` solo se agregaron 2 líneas. Nada fuera de `touches`.

**Decisiones menores**
- El mensaje del 409 es «La venta no existe, no está confirmada o ya fue facturada.». El del ticket («no existe o ya fue facturada») no cubre el caso de una venta pendiente, que también da 409.
- Una venta inexistente da 409, como pide el ticket, y no 404. Así una sola consulta condicionada cubre los tres casos.
- La factura de una persona natural sin cédula se emite: BR-FAC-07 dice «cédula si tiene».
- `taxRate` se devuelve como `"0.15"`. Los montos van como string con 2 decimales.

**Verificación**
- Tests nuevos: API +35.
  - El test del service usa una base falsa: `$transaction` trabaja sobre una copia y solo la guarda si no hay error, como Postgres. Así los tests revisan números reales después de un rollback y no llamadas a mocks.
  - Cubren: dos facturas seguidas reciben 1 y 2 (`000001`, `000002`); una falla después de incrementar el contador (error en el `INSERT`) no consume número y la siguiente recibe el 1; BR-FAC-03 con RUC `null` y `"   "` da 422, la venta sigue `CONFIRMED` y no se consume número; venta pendiente, en registro, inexistente o ya facturada da 409 sin consumir número.
  - BR-FAC-04 (6 casos, entre ellos 1234.30 → 185.15, half-up y no half-even). BR-FAC-05/07: reimprimir después de cambiar el cliente muestra los datos congelados. Filtros D-16, paginación y la fila de pendientes.
  - Controller con el guard real: ADMIN y BILLING pasan; SELLER e INVENTORY dan 403 en los 4 endpoints. DTOs: `saleId` vacío o campos de más → 400; `number=000012` → 12.
- Mutaciones: cada una hace fallar al menos un test. Incrementar el contador con el cliente raíz y no con `tx`, quitar la condición `CONFIRMED`, saltarse el chequeo del RUC, chequear el RUC sin `trim`, redondear half-even, filtrar fechas en UTC.
- **Postgres 17.5 real, local y desechable** (binarios de `@embedded-postgres/linux-x64` en el puerto 54341, con varios backends, no PGlite). Se aplicó `migrate deploy` sobre una base nueva y datos propios. No se corrió `prisma:seed`. Antes de escribir, el script comprobaba que la API leía esa base. La API compilada pasó 30 de 30 comprobaciones por HTTP, y la corrida se repitió 3 veces:
  - empresa sin RUC → 422; venta pendiente, en registro o inexistente → 409. Un trigger local hace fallar el `INSERT` de una factura después del `UPDATE` de la secuencia → 500. Después de esas fallas, `last_value` sigue en 0 y las ventas siguen `CONFIRMED`.
  - **concurrencia**: 45 POST simultáneos en orden aleatorio, 30 ventas válidas, 10 duplicados, 4 sin RUC y 1 que falla después del `UPDATE` → exactamente 30 × 201, 10 × 409, 4 × 422 y 1 × 500. Los números son exactamente 1..30, sin huecos ni repetidos, y hay una factura por venta. En la base: 30 facturas, `last_value = 30` y 30 ventas `INVOICED`. Ni la API ni Postgres registraron deadlocks ni timeouts de transacción.
  - búsqueda por `000012`, por cliente y por RUC; filtro por fecha en hora de Nicaragua (hoy → 30, mañana → 0); paginación; detalle con líneas, garantía, vendedor y emisor; 1234.30 → IVA 185.15 y total 1419.45; datos del cliente congelados después de editarlo; SELLER e INVENTORY → 403; ADMIN lee; PUT, PATCH y DELETE → 404.
  - El script, los binarios y la base vivieron en `.tmp-t014/` dentro del worktree y ya se borraron.
- `pnpm run verify` en verde: API 281 tests y cliente 70.

**Pendientes**
- T-015: tomar la pantalla «Generar factura» de `GET /invoices/pending` (trae las líneas y la factura que saldría). Si es empresa sin RUC, `customerType === "COMPANY"` y `customerRuc` vacío. Después de emitir, invalidar las consultas de pendientes y emitidas.
- T-020: documentar los 4 endpoints, `displayNumber` y los códigos 409 y 422.
- Sin migraciones ni comandos de base pendientes.
