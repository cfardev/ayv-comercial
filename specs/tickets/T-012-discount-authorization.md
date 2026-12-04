---
id: T-012
title: Cola de autorización de descuentos (API + UI del Administrador)
status: todo
phase: 2
depends_on: [T-011]
parallel_safe: true
touches:
  - apps/api/src/modules/sales/ (solo los endpoints authorize/reject y su service)
  - apps/client/src/modules/sales/authorization/ (nuevo)
  - apps/client/src/pages/sales-authorizations-page.tsx (nuevo)
  - apps/client/src/App.tsx (ruta /ventas/autorizaciones)
  - apps/client/src/pages/dashboard-home-page.tsx (widget)
requirements: [RF-8, RNF-6, D-05, BR-SAL-06, BR-SAL-07]
---

## Objetivo

Escenario «Autorizar descuento» (monografía, tabla 9) con la cola de pendientes (D-05).

## Contexto (leer antes)

- Monografía, tabla 9 (escenario «Autorizar descuento»), figura 25
- `specs/spec/03-business-rules.md` (BR-SAL-06, BR-SAL-07)
- `confirmSale(tx, …)` de T-011

## Alcance

**Incluye**
- `GET /api/sales/pending-authorization` (`sales:authorize`): ventas `PENDING_AUTHORIZATION`, de la más antigua a la más nueva, con las líneas que requieren autorización resaltadas.
- `POST /api/sales/:id/authorize`: en una transacción, verifica que siga pendiente (si no → 409), fija `authorizedById`/`authorizedAt` y llama a `confirmSale`. Sin existencias → 409 y la venta sigue pendiente (BR-SAL-07).
- `POST /api/sales/:id/reject` `{ reason }` (obligatorio, 5–300 caracteres): pasa a `IN_PROGRESS` y guarda `rejectionReason`.
- Concurrencia: dos admins aprobando a la vez no deben descontar dos veces (transición condicional `WHERE status = 'PENDING_AUTHORIZATION'`).
- UI `/ventas/autorizaciones` (solo ADMIN): lista o tarjetas con vendedor, cliente, total, descuento total y líneas con descuento > C$100 o mayoreo; acciones «Autorizar» y «Rechazar» (diálogo con el motivo). El inicio del ADMIN muestra el contador de pendientes con un enlace.

## Criterios de aceptación

- [ ] Test: autorizar descuenta el stock y deja la venta `CONFIRMED`.
- [ ] Test: autorizar dos veces la misma venta → la segunda da 409 y el stock se descuenta una sola vez.
- [ ] Test: rechazar sin motivo → 400; con motivo → `IN_PROGRESS`.
- [ ] Un `SELLER` recibe 403 en estos endpoints.
- [ ] `pnpm run verify` en verde.

## Notas de cierre

_(Las llena el trabajador.)_
