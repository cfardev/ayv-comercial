---
id: T-014
title: API de facturación — numeración correlativa, IVA y sin anulación
status: todo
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

_(Las llena el trabajador.)_
