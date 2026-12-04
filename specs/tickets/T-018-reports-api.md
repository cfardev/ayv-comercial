---
id: T-018
title: API de reportes — productos que más y menos se mueven, ventas por vendedor y ROI por entrada
status: todo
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

_(Las llena el trabajador.)_
