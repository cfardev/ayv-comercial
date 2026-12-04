---
id: T-007
title: Gestión de proveedores
status: todo
phase: 1
depends_on: [T-003]
parallel_safe: true
touches:
  - apps/api/src/modules/suppliers/
  - apps/client/src/modules/suppliers/
  - apps/client/src/pages/proveedor*.tsx
  - apps/client/src/pages/proveedores-page.tsx
requirements: [RF-12]
---

## Objetivo

Caso de uso «Gestionar proveedor» (monografía, tabla C5) para `ADMIN` e `INVENTORY`. El módulo ya existe: hay que alinearlo con el nuevo schema.

## Contexto (leer antes)

- Monografía, Anexo C, tabla C5
- `specs/spec/01-domain-model.md` (`Supplier`: `taxId` pasa a `ruc`; se elimina `commercialConditions`; ya no hay relación con productos)

## Alcance

**Incluye**
- Campos: `name` (nombre o razón social, único), `ruc` (único, 14 caracteres normalizados), `phone`, `address`, `contactName`, `email` (con formato válido si viene).
- Endpoints existentes adaptados: listar (búsqueda por nombre, RUC o contacto; Activos por defecto), detalle, crear, editar, desactivar, reactivar; más un selector liviano de activos para la pantalla de entradas.
- Quitar todo lo relacionado con productos por proveedor y órdenes de compra.
- UI adaptada a los campos.

## Criterios de aceptación

- [ ] Duplicado de nombre o RUC → 409 con un mensaje claro.
- [ ] `SELLER` y `BILLING` reciben 403.
- [ ] Tests del service: crear, duplicado, desactivar.
- [ ] `pnpm run verify` en verde.

## Notas de cierre

_(Las llena el trabajador.)_
