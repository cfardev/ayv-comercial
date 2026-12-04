---
id: T-003
title: Matriz de permisos de 4 roles, filtrado de costos y menú por rol
status: todo
phase: 0
depends_on: [T-002]
parallel_safe: false
touches:
  - apps/api/src/auth/
  - apps/api/src/common/
  - apps/client/src/lib/permission-keys.ts
  - apps/client/src/lib/auth-context.tsx
  - apps/client/src/components/protected-route.tsx
  - apps/client/src/layouts/dashboard-layout.tsx
  - apps/client/src/App.tsx
  - apps/client/src/pages/dashboard-home-page.tsx
requirements: [RF-1, RNF-4, RNF-5]
---

## Objetivo

Que cada rol vea y pueda hacer exactamente lo de `02-roles-permissions.md`, en la API y en la UI, y dejar listo el helper que quita los costos y que usarán los módulos.

## Contexto (leer antes)

- `specs/spec/02-roles-permissions.md` (matriz normativa)
- `specs/spec/05-ui.md` (menú por rol)
- Código actual: `apps/api/src/auth/permissions/`, `apps/client/src/lib/permission-keys.ts`

## Alcance

**Incluye**
- `PERMISSION_KEYS` con todas las claves de la matriz (incluidas las de módulos que aún no existen: `sales:*`, `invoices:*`, `alerts:read`, `reports:read`, `stock:read`, `products:view-cost`, `products:pricing`, `products:threshold`, `inventory-entries:cost-history`, `users:reset-password`).
- `ROLE_PERMISSIONS` para `ADMIN`, `SELLER`, `INVENTORY` y `BILLING` según la matriz.
- Un helper reutilizable en la API, por ejemplo `common/utils/cost-visibility.ts`, para saber si el usuario puede ver costos y quitar los campos de costo de un objeto o lista. Con test.
- Espejo de las claves en el cliente; helper `can(permission)` en `auth-context`.
- `dashboard-layout.tsx`: menú lateral generado desde una sola config con la tabla de `05-ui.md`, filtrado por permiso; drawer en móvil.
- `protected-route.tsx`: soportar el permiso requerido por ruta; si no lo tiene, redirige a `/` con un toast "No tienes permiso para acceder a esta sección".
- Inicio (`/`): accesos rápidos por rol. Los widgets de alertas y autorizaciones los agregan T-012 y T-017.
- Las rutas de módulos que aún no existen (ventas, facturación, alertas, reportes) **no** se agregan aquí: las agrega su ticket.

**Fuera de alcance**
- Aplicar el filtrado de costos en cada endpoint: lo hace cada ticket de módulo usando el helper.

## Tareas

1. Reescribir `permission-keys.ts` y `role-permissions.ts` (API) y el espejo del cliente.
2. Helper de visibilidad de costos + test.
3. Config del menú, layout responsive y guard de rutas.
4. Ajustar los `@RequirePermissions` existentes que referencien claves renombradas.
5. `pnpm run verify`.

## Criterios de aceptación

- [ ] Test que recorre la matriz: para cada rol, `getPermissionsForRole(role)` coincide con `02-roles-permissions.md`.
- [ ] Con cada uno de los 4 usuarios del seed, el menú muestra solo las secciones de su columna en `05-ui.md`.
- [ ] Entrar por URL a una sección sin permiso redirige a `/` con el aviso.
- [ ] El helper de costos tiene tests (con y sin permiso, objeto y lista).
- [ ] `pnpm run verify` en verde.

## Verificación

```bash
pnpm --filter @ayv-comercial/api test -- permissions
pnpm run verify
```

## Notas de cierre

_(Las llena el trabajador.)_
