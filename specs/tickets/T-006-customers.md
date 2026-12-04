---
id: T-006
title: Gestión de clientes (persona natural y empresa)
status: todo
phase: 1
depends_on: [T-003]
parallel_safe: true
touches:
  - apps/api/src/modules/customers/
  - apps/client/src/modules/customers/
  - apps/client/src/pages/cliente*.tsx
  - apps/client/src/pages/clientes-page.tsx
requirements: [RF-3]
---

## Objetivo

Caso de uso «Gestionar cliente» (monografía, tabla C2) para `ADMIN`, `SELLER` y `BILLING`.

## Contexto (leer antes)

- Monografía, Anexo C, tabla C2; proceso 7.6.3 (datos de la factura)
- `specs/spec/01-domain-model.md` (`Customer`, `CustomerType`)

## Alcance

**Incluye**
- `INDIVIDUAL`: `name` y `phone` obligatorios; `idCard` (cédula) opcional, con formato nicaragüense `000-000000-0000X` (aceptar con o sin guiones y normalizar).
- `COMPANY`: `name` (razón social), `ruc` y `phone` obligatorios. RUC de 14 caracteres alfanuméricos (normalizar a mayúsculas).
- `address` opcional (necesaria para ventas con envío).
- Duplicados: `idCard` o `ruc` repetidos → 409.
- Endpoints: listar (paginado; búsqueda por nombre, cédula, RUC o teléfono; filtros de tipo y estado, Activos por defecto), detalle, crear, editar, desactivar, reactivar.
- Un endpoint liviano de búsqueda para el selector de cliente en ventas (`GET /api/customers/search?q=`, solo activos, máximo 10).
- UI: formulario que cambia sus campos según el tipo; tabla y tarjetas en móvil.

## Criterios de aceptación

- [ ] Una empresa sin RUC no se guarda ("El RUC es obligatorio para empresas").
- [ ] Tests: validación por tipo, normalización de cédula y RUC, duplicados.
- [ ] `INVENTORY` recibe 403.
- [ ] `pnpm run verify` en verde.

## Notas de cierre

_(Las llena el trabajador.)_
