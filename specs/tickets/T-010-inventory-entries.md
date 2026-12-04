---
id: T-010
title: Entradas de mercancía por compra e historial de costos
status: todo
phase: 1
depends_on: [T-007, T-008, T-009]
parallel_safe: true
touches:
  - apps/api/src/modules/inventory-entries/
  - apps/client/src/modules/inventory-entries/
  - apps/client/src/pages/inventory-entr*.tsx
  - apps/client/src/App.tsx (rutas /inventario/entradas*)
requirements: [RF-5, RNF-6, BR-INV-01..05]
---

## Objetivo

Caso de uso «Gestionar entrada de mercancía» (monografía, tabla C3): registrar compras que suman existencias en una bodega y guardan el costo de cada compra.

## Contexto (leer antes)

- Monografía, tabla C3, proceso 7.6.4, política de inventario (7.4)
- `specs/spec/03-business-rules.md` (BR-INV-01 a BR-INV-05)
- `specs/spec/02-roles-permissions.md` (cost-history solo ADMIN)

## Alcance

**Incluye**
- `POST /api/inventory-entries` (`inventory-entries:create`): `{ supplierId, warehouseId, entryDate?, notes?, items: [{ productId, quantity, unitCost }] }`. En **una transacción**: crea la entrada y sus líneas, hace upsert de `Stock` sumando la cantidad, escribe un `InventoryMovement` `ENTRY` por línea (previous/new) y actualiza `Product.cost` (BR-INV-04).
- No se permiten productos repetidos en la misma entrada (se suman o se rechaza; elige uno y documéntalo).
- `GET /api/inventory-entries` (paginado; filtros de proveedor, bodega, fechas y producto) y `GET /:id`. Para quien no tiene `inventory-entries:cost-history`, las respuestas **no traen** `unitCost` ni totales de costo.
- `GET /api/inventory-entries/cost-history/:productId` (dentro de este módulo, para no tocar `products`, que T-017 modifica en paralelo), solo ADMIN: fecha, proveedor, bodega, cantidad y costo unitario de cada compra; «Producto sin entradas registradas» si no hay.
- UI: listado de entradas; formulario «Nueva entrada» (proveedor, bodega, fecha, líneas con buscador de producto, cantidad y costo; total calculado visible solo para ADMIN, porque INVENTORY escribe el costo pero no ve el total acumulado); detalle; botón «Historial de costos» por producto en el módulo de entradas (solo ADMIN). Si se quiere el acceso desde la pantalla de productos, se agrega después en un ticket aparte, sin solaparse con T-017.
- Borrar todo resto de la relación con órdenes de compra.

## Criterios de aceptación

- [ ] Test: una entrada de 2 líneas sube el stock de esa bodega, crea 2 movimientos `ENTRY` con previous/new correctos y actualiza `Product.cost`.
- [ ] Test: si una línea es inválida (producto inactivo, cantidad 0), no se guarda nada (rollback).
- [ ] Test: la respuesta para `INVENTORY` no contiene `unitCost`.
- [ ] No existe ningún endpoint que modifique `Stock` fuera de entradas y ventas.
- [ ] `pnpm run verify` en verde.

## Notas de cierre

_(Las llena el trabajador.)_
