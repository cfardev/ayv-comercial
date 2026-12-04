---
id: T-009
title: Consulta de existencias por bodega
status: todo
phase: 1
depends_on: [T-008]
parallel_safe: true
touches:
  - apps/api/src/modules/inventory-stock/
  - apps/client/src/modules/inventory-stock/
  - apps/client/src/pages/stock-page.tsx
  - apps/client/src/App.tsx (ruta /inventario/existencias)
requirements: [RF-6, RNF-3, RNF-5]
---

## Objetivo

Proceso 7.6.1 resuelto: el vendedor consulta al instante la disponibilidad, la bodega, la cantidad y el precio vigente de un producto, sin llamar a nadie.

## Contexto (leer antes)

- Monografía 7.6.1, escenario «Buscar producto» (tabla 8), figura 24 (estados de existencias)
- `specs/spec/01-domain-model.md` (`Warehouse`, `Stock`)
- `specs/spec/03-business-rules.md` (BR-ALR-01, para el estado "stock bajo")

## Alcance

**Incluye**
- `GET /api/stock` (`stock:read`): paginado; búsqueda por nombre, marca o código de barras; filtros de bodega y de estado (`available | low | out`). Cada fila: producto (código, nombre, marca, precio, garantía), cantidad por bodega, total y estado derivado por bodega (`OUT` si 0; `LOW` si `0 < qty ≤ threshold` con `threshold > 0`; si no, `AVAILABLE`). Solo productos activos. **Sin costo.**
- `GET /api/stock/:productId`: el mismo detalle de un producto.
- `GET /api/warehouses`: lista de las 2 bodegas (para selectores).
- UI `/inventario/existencias`: buscador con foco automático, resultados como tarjetas grandes en móvil (nombre, precio, badge por bodega con la cantidad y un color por estado) y tabla en escritorio. Mensaje «Sin resultados».
- Rendimiento (RNF-3): la búsqueda responde en < 2 s con 1 000 productos (índices en `name` y `barcode`; agregar `pg_trgm` si hace falta va en su propia migración, y el ticket deja de ser `parallel_safe`).

## Criterios de aceptación

- [ ] Un producto sin entradas aparece con 0 en ambas bodegas y estado «Sin existencias».
- [ ] Tests del service: cálculo del estado por bodega (out, low, available, threshold 0).
- [ ] `BILLING` recibe 403; `SELLER` sí puede consultar.
- [ ] `pnpm run verify` en verde.

## Notas de cierre

_(Las llena el trabajador.)_
