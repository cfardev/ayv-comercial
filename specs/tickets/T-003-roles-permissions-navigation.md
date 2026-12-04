---
id: T-003
title: Matriz de permisos de 4 roles, filtrado de costos y menú por rol
status: done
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

**Hecho**
- API: `PERMISSION_KEYS` con todas las claves de la matriz (`inventory-stock:read` pasa a `stock:read`). `ROLE_PERMISSIONS` según `02-roles-permissions.md`; `SELLER` pierde `inventory-movements:read`, que la matriz no le da.
- Helper `common/utils/cost-visibility.ts`: `canViewCost(role, permission = products:view-cost)` y `stripCost(objeto | lista)`, que quita `cost` y `unitCost` (copia superficial; las líneas anidadas se pasan aparte, p. ej. `stripCost(entry.items)`). Uso en un módulo: `canViewCost(req.user.roleSlug) ? data : stripCost(data)`.
- Cliente: espejo de claves en `lib/permission-keys.ts`; `can(permission)` en `auth-context` (ADMIN siempre `true`).
- Menú: una sola config, `layouts/nav-items.ts`, con las 15 secciones de `05-ui.md` en su orden y agrupadas (General, Comercial, Inventario, Catálogo, Administración). El layout, los accesos rápidos de Inicio y el guard de rutas leen esa config. En móvil, el drawer es el `Sidebar` de shadcn.
- Guard: `ProtectedRoute` toma el permiso de la sección dueña de la ruta (la URL más larga que la contiene: `/ventas/nueva` pide `sales:create`, `/ventas/123` pide `sales:read-own`). Sin permiso, redirige a `/` con el toast «No tienes permiso para acceder a esta sección». Las rutas nuevas de T-012, T-013, T-015, T-017 y T-019 quedan protegidas solas en cuanto se agregan en `App.tsx`.
- Inicio: accesos rápidos = secciones visibles del menú. Se borró el panel de ejemplo con pedidos y despachos inventados.

**Archivos principales**: `apps/api/src/auth/permissions/{permission-keys.ts,role-permissions.map.ts,role-permissions.map.spec.ts}`, `apps/api/src/common/utils/cost-visibility{.ts,.spec.ts}`, `apps/client/src/layouts/{nav-items.ts,nav-items.test.ts,dashboard-layout.tsx}`, `apps/client/src/components/{protected-route.tsx,protected-route.test.tsx}`, `apps/client/src/lib/{permission-keys.ts,auth-context.tsx}`, `apps/client/src/App.tsx`, `apps/client/src/pages/dashboard-home-page.tsx`.

**Fuera de `touches`, mínimo**
- Toast: el repo no tenía ninguna librería. Se agregó `sonner` con `shadcn add sonner` (`apps/client/package.json`, `pnpm-lock.yaml`, `components/ui/sonner.tsx`). El `<Toaster />` se monta en `App.tsx`. Queda disponible para los demás tickets.
- Archivos nuevos `layouts/nav-items.ts` y su test, junto al layout: la config la comparten el layout, Inicio y el guard.
- Rutas de `App.tsx` renombradas a las de `05-ui.md`: `inventario/stock` → `inventario/existencias`, `inventario/entries` → `inventario/entradas`, `inventario/movements` → `inventario/movimientos`. Sin el cambio, el menú apuntaba a rutas inexistentes. T-009, T-010 y T-016 ya encuentran su ruta creada. También se actualizó la redirección de INVENTORY en `login-form.tsx`.
- `App.tsx`: ruta comodín `*` → `/`. Las secciones del menú cuyo módulo aún no existe (Ventas, Nueva venta, Autorizaciones, Facturación, Alertas, Reportes) llevan al Inicio hasta que su ticket agregue la ruta.
- Controladores `products` e `inventory-stock` (`@RequirePermissions` renombrados, tarea 4): su `canViewCost` privado ahora llama al helper. Antes usaba `products:update`, así que INVENTORY recibía costos (RNF-5). `PATCH /products/:id/pricing` pide `products:pricing` en vez de `products:update`. En el cliente, `productos-page.tsx` y `stock-page.tsx` usan `products:view-cost` / `products:pricing` (cambio de una clave cada uno). El resto del filtrado por endpoint sigue en T-008, T-009 y T-010.

**Decisiones menores**
- «Productos» en el menú se rige por `products:update`: `products:read` lo tienen los 4 roles (búsqueda en ventas y facturación) y con él el menú no coincidiría con `05-ui.md`. Las subrutas (`/nuevo`, `/:id/editar`) heredan el permiso de su sección; con la matriz actual da el mismo resultado que pedir create/update.
- `users:delete` se queda como clave heredada solo de ADMIN (`TODO(T-005)`), porque el endpoint de borrado físico sigue existiendo y T-005 lo elimina. El test de la matriz la declara aparte como `LEGACY_ADMIN_ONLY`.
- El pie del menú muestra el rol en vez del correo, que ahora es opcional.
- Test de espejo: `role-permissions.map.spec.ts` lee `apps/client/src/lib/permission-keys.ts` y falla si las claves del cliente y de la API divergen.

**Verificación**
- `pnpm --filter @ayv-comercial/api test -- permissions`: matriz por rol (4 casos), ADMIN = todas las claves, espejo del cliente y helper de costos (con y sin permiso, objeto y lista).
- Cliente: `nav-items.test.ts` comprueba, con los permisos de cada rol según `02`, que el menú es exactamente su columna de `05-ui.md`. `protected-route.test.tsx` monta `App` real: un SELLER que entra a `/usuarios` acaba en `/` con el toast. Si se desactiva el guard, el test falla.
- En el navegador (Vite dev, sesión inyectada en `localStorage`, sin API ni base): ADMIN ve las 15 secciones. SELLER, a 375 px, ve Inicio, Ventas, Nueva venta, Clientes y Existencias en el drawer; desde `/usuarios` vuelve a `/` con un solo toast.
- `pnpm run verify` en verde: API 21 tests, cliente 28 tests.

**Pendientes**
- Las sesiones abiertas antes del despliegue guardan los permisos viejos (`inventory-stock:read`) hasta volver a iniciar sesión (24 h como máximo). Mientras tanto, a SELLER e INVENTORY se les oculta Existencias. ADMIN no se ve afectado.
- Las páginas viejas siguen usando `hasPermissionOrSystemAdmin(...)` directamente. Cada ticket que las reescriba debería pasarlas a `can()`.
- T-005: borrar `USERS_DELETE` en la API, en el cliente y en `LEGACY_ADMIN_ONLY` del test.
- T-017 agrega la campana al encabezado. El encabezado todavía no muestra nombre y rol (están en el pie del menú).
