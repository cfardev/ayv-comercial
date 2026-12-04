---
id: T-006
title: Gestión de clientes (persona natural y empresa)
status: done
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

**Hecho**
- API (`modules/customers`):
  - Reglas por tipo en el service, sobre el registro combinado (lo guardado más el PATCH), así que también aplican al editar. `INDIVIDUAL`: cédula opcional; con o sin guiones se guarda como `000-000000-0000X` y la letra en mayúscula. `COMPANY`: RUC obligatorio («El RUC es obligatorio para empresas»), 14 caracteres alfanuméricos, en mayúsculas.
  - Cada tipo guarda solo su identificación: una empresa queda con `idCard = null` (lo dice `01-domain-model.md`) y una persona natural con `ruc = null`. Si una persona pasa a empresa, se borra su cédula.
  - Duplicados: se quitó la consulta previa. El índice único de la base decide y el error `P2002` se convierte en 409 («Ya existe un cliente con esa cédula» / «… con ese RUC»). Así también cubre dos altas simultáneas.
  - DTOs: `name` y `phone` se recortan y son obligatorios, con mensajes en español. El listado valida `type` (enum), `status` (`true | false | ALL`, Activos por defecto), `page` y `limit` (por defecto 10, máximo 100), como pide `04-conventions.md`.
  - Búsqueda por nombre, cédula, RUC o teléfono. Una cédula completa escrita sin guiones también encuentra la guardada.
  - Endpoint nuevo `GET /api/customers/search?q=`: solo activos, máximo 10, ordenados por nombre (`customers:read`). Sin `q`, devuelve los 10 primeros.
  - Desactivar y reactivar pasan a `POST /:id/deactivate` y `POST /:id/reactivate`, igual que marcas, proveedores, productos y usuarios. Antes eran `PATCH /:id/activate`.
- Cliente: formulario cuyos campos dependen del tipo (Persona natural: nombre completo y cédula opcional; Empresa: razón social y RUC obligatorio), con el mismo esquema Zod que la API. Teléfono obligatorio y dirección opcional («Necesaria para ventas con envío»). Se quitó el correo, que ya no existe en el modelo. El listado tiene filtro por tipo, estado (Activos por defecto) y búsqueda. Desde `md` se ve la tabla y en móvil, tarjetas. Las acciones se muestran según `can()`.

**Archivos principales**: `apps/api/src/modules/customers/{customers.service.ts,customers.controller.ts,dto/*.ts,customers.service.spec.ts,customers.controller.spec.ts}`, `apps/client/src/modules/customers/{types/schema.ts,types/schema.test.ts,types/api.ts,components/customer-form.tsx,components/customers-table.tsx,hooks/use-customers.ts}`, `apps/client/src/pages/{clientes-page.tsx,cliente-create-page.tsx,cliente-edit-page.tsx}`.

**Decisiones menores**
- La auditoría sigue el patrón de los demás módulos (`userAuditLog` fuera de transacción). La acción `CUSTOMER_ACTIVATED` pasa a `CUSTOMER_REACTIVATED`, como en los otros módulos. Ya no se guarda `salesCount` en el detalle de la desactivación: era solo informativo.
- Un `limit` mayor que 100 devuelve 400, igual que el selector de marcas, en lugar de recortarse.
- El RUC no admite guiones ni espacios: la spec solo pide pasarlo a mayúsculas.
- La página de edición sigue recibiendo el cliente por `location.state`, como proveedores. Si se recarga, vuelve al listado.

**Verificación**
- Tests de API: `customers.service.spec.ts` (validación por tipo, normalización de cédula y RUC, duplicados, filtros y búsqueda) y `customers.controller.spec.ts` (INVENTORY recibe 403 en los 7 endpoints, con el `PermissionsGuard` y el `UserPermissionsService` reales; ADMIN, SELLER y BILLING pasan; validación de los DTOs). Si se quita `@RequirePermissions` de un endpoint, el test falla (comprobado). Cliente: `schema.test.ts`.
- Contra un Postgres local desechable (`prisma dev`, ya borrado; `.env` local sin datos de producción, el symlink está restaurado), con `migrate deploy` y el seed: los 7 endpoints dieron el código esperado (400 empresa sin RUC, 201 con RUC en minúsculas guardado en mayúsculas, 409 por RUC y cédula repetidos, 400 cédula mal formada, 400 al pasar una persona a empresa sin RUC, filtros, `limit=500` → 400, el selector oculta inactivos, 403 de INVENTORY en todo). Esto confirma que el adaptador `pg` devuelve `P2002`.
- En el navegador a 375 px (SELLER): tarjetas sin scroll horizontal, error en línea por RUC faltante, el 409 del servidor se muestra en el formulario, alta, desactivar y reactivar.
- `pnpm run verify` en verde: API 57 tests, cliente 36 tests.

**Pendientes**
- T-013 (Nueva venta) consume `GET /api/customers/search`. No se agregó un hook de cliente para el selector porque ese ticket lo hará.
- Los mensajes por defecto de `class-validator` en inglés (por ejemplo «phone must be a string») aparecen junto a los nuevos en español si alguien llama a la API sin pasar por el formulario. Es el patrón de todos los DTOs del repo y no se tocó.
