---
id: T-017
title: Alertas de bajo inventario y umbral de stock
status: todo
phase: 3
depends_on: [T-009]
parallel_safe: true
touches:
  - apps/api/src/modules/alerts/ (nuevo)
  - apps/api/src/modules/products/ (solo el endpoint PATCH /:id/threshold)
  - apps/api/src/app.module.ts
  - apps/client/src/modules/alerts/ (nuevo)
  - apps/client/src/pages/alerts-page.tsx (nuevo)
  - apps/client/src/layouts/dashboard-layout.tsx (campana en el encabezado)
  - apps/client/src/pages/dashboard-home-page.tsx (widget)
  - apps/client/src/App.tsx (ruta /alertas)
requirements: [RF-10, D-08, BR-ALR-01, BR-ALR-02]
---

## Objetivo

Escenarios «Definir umbral de stock» y «Consultar alertas» (monografía, tabla C4).

## Contexto (leer antes)

- Monografía, tabla C4, figura 24
- `specs/spec/03-business-rules.md` (BR-ALR-01, BR-ALR-02)

## Alcance

**Incluye**
- `PATCH /api/products/:id/threshold` `{ lowStockThreshold }` (entero 0–100 000; solo `products:threshold`).
- `GET /api/alerts/low-stock` (`alerts:read`): pares producto–bodega en alerta (BR-ALR-01), con producto, bodega, cantidad y umbral, ordenados por la cantidad. `GET /api/alerts/low-stock/count` para la campana.
- UI `/alertas`: lista (tarjetas en móvil) con un badge «Sin existencias» o «Stock bajo»; para ADMIN, acción «Definir umbral» por producto (diálogo). Campana en el encabezado con el contador para ADMIN e INVENTORY (se refresca al navegar y cada 60 s); widget en el inicio.
- Mover la edición del umbral fuera del formulario de producto, si estaba ahí.

## Criterios de aceptación

- [ ] Test BR-ALR-01: umbral 0 nunca alerta; quantity == umbral alerta; producto inactivo no alerta.
- [ ] `INVENTORY` ve las alertas pero recibe 403 al cambiar el umbral.
- [ ] Al vender hasta bajar del umbral, la alerta aparece sin hacer nada más.
- [ ] `pnpm run verify` en verde.

## Notas de cierre

_(Las llena el trabajador.)_
