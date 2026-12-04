---
id: T-016
title: Adaptar la bitácora de movimientos de inventario (kardex) a entradas y ventas
status: todo
phase: 3
depends_on: [T-010, T-011]
parallel_safe: true
touches:
  - apps/api/src/modules/inventory-movements/
  - apps/client/src/modules/inventory-movements/
  - apps/client/src/pages/inventory-movements-page.tsx
  - apps/client/src/App.tsx (ruta /inventario/movimientos)
requirements: [RF-5, RF-7, S-07, BR-INV-02]
---

## Objetivo

El módulo de movimientos ya existe (CU13). Hay que alinearlo con el nuevo modelo: solo `ENTRY`/`EXIT`, con bodega, y con enlaces a la entrada o la venta que lo originó.

## Contexto (leer antes)

- `specs/spec/01-domain-model.md` (`InventoryMovement`)
- `specs/spec/00-overview.md` (S-07)
- Módulo y tests actuales: `inventory-movements.service.spec.ts`

## Alcance

**Incluye**
- Quitar `ADJUSTMENT`, `reason` y cualquier referencia a órdenes de compra.
- Filtros: producto, bodega, tipo, fechas (día completo incluido, el fix existente), usuario. Solo `ADMIN` e `INVENTORY`.
- Cada fila: fecha, producto, bodega, tipo, cantidad, anterior → nuevo, usuario y referencia con enlace (entrada → `/inventario/entradas/:id`, venta → `/ventas/:id`).
- Mantener la exportación a Excel y PDF existente, con las columnas nuevas.
- Actualizar los tests existentes.

## Criterios de aceptación

- [ ] Tras una entrada y una venta de prueba, el kardex muestra ambos movimientos con la bodega y la referencia correctas.
- [ ] Tests actualizados y en verde.
- [ ] `pnpm run verify` en verde.

## Notas de cierre

_(Las llena el trabajador.)_
