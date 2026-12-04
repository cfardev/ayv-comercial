---
id: T-013
title: UI de ventas — nueva venta, listado, detalle y reenvío tras rechazo
status: todo
phase: 2
depends_on: [T-011]
parallel_safe: true
touches:
  - apps/client/src/modules/sales/ (excepto authorization/)
  - apps/client/src/pages/sales-*.tsx (nuevas, excepto authorizations)
  - apps/client/src/App.tsx (rutas /ventas, /ventas/nueva, /ventas/:id)
requirements: [RF-7, RF-8, RNF-1, RNF-2, RNF-3]
---

## Objetivo

Pantalla «Nueva venta» (monografía, figura 35) y la consulta de ventas, pensadas para usarse en el teléfono del vendedor.

## Contexto (leer antes)

- Monografía, tabla 9, figura 35 (presentación), figura 31 (navegación)
- `specs/spec/03-business-rules.md` (BR-SAL-02, BR-SAL-03, BR-SAL-04, BR-SAL-09)
- `specs/spec/05-ui.md`
- API de T-011; búsqueda de clientes de T-006; existencias de T-009

## Alcance

**Incluye**
- `/ventas/nueva`:
  1. Cliente: buscador (nombre, cédula, RUC o teléfono) con «Nuevo cliente» en un diálogo (reutiliza el formulario de T-006).
  2. Productos: buscador que muestra el precio y las existencias por bodega; al agregar se elige la bodega (por defecto la que tenga más) y la cantidad (no más que lo disponible).
  3. Descuento por unidad en cada línea; aviso en línea cuando la línea requiere autorización (misma función que la API: copia la lógica pura de T-011 al cliente o compártela, sin duplicar reglas a mano).
  4. Resumen: subtotal, descuento, total, IVA 15 % estimado y total a pagar.
  5. Dirección de envío opcional (precargada con la del cliente).
  6. «Registrar venta» → confirmación: "Venta confirmada" o "Venta enviada a autorización".
- `/ventas`: listado paginado con filtros (cliente, vendedor —solo ADMIN—, fechas, estado; badges de estado) y tarjetas en móvil.
- `/ventas/:id`: detalle; si está `IN_PROGRESS` y es mía (o soy ADMIN), muestra el motivo de rechazo y «Corregir y reenviar» (reabre el formulario precargado → `PUT`).
- Usable a 375 px.

## Criterios de aceptación

- [ ] Tests de la lógica de totales y de autorización en el cliente (o test de que se usa la función compartida).
- [ ] El flujo completo funciona con el usuario `vendedor`: venta normal → confirmada; venta con descuento de 150 → pendiente; tras el rechazo, corregir → confirmada.
- [ ] Sin scroll horizontal a 375 px en `/ventas/nueva`.
- [ ] `pnpm run verify` en verde.

## Notas de cierre

_(Las llena el trabajador.)_
