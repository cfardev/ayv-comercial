---
id: T-011
title: API de ventas — registrar, reglas de descuento y descuento de inventario
status: todo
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

_(Las llena el trabajador.)_
