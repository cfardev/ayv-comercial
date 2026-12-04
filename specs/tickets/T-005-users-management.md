---
id: T-005
title: Gestión de usuarios (registrar, buscar, modificar, desactivar, restablecer contraseña)
status: done
phase: 1
depends_on: [T-004]
parallel_safe: true
touches:
  - apps/api/src/modules/users/
  - apps/client/src/pages/usuarios-page.tsx
  - apps/client/src/modules/users/
requirements: [RF-2, RNF-4]
---

## Objetivo

Caso de uso «Gestionar usuario» (monografía, tabla C1), solo para `ADMIN`.

## Contexto (leer antes)

- Monografía, Anexo C, tabla C1 (los 5 escenarios)
- `specs/spec/02-roles-permissions.md`
- Módulo actual: `apps/api/src/modules/users`

## Alcance

**Incluye**
- Campos: `fullName`, `username` (único, 3–30 caracteres, minúsculas, números, `.` y `_`), `email` (opcional, único si viene), `role` (uno de los 4), `status`.
- Endpoints: listar (paginado; búsqueda por nombre o usuario; filtros de rol y estado, Activos por defecto), detalle, crear (con contraseña inicial), editar (sin contraseña), desactivar, reactivar, `POST /api/users/:id/reset-password` con la nueva contraseña (mínimo 8 caracteres).
- Reglas: un admin no se puede desactivar a sí mismo ni quitarse el rol `ADMIN` si es el último admin activo. Contraseñas con bcrypt. Cada acción queda en `UserAuditLog`.
- Si existe un endpoint de borrado físico de usuarios (`USERS_DELETE`), se elimina: los usuarios nunca se borran.
- UI: tabla (tarjetas en móvil), buscador, filtros, «Nuevo usuario», editar, desactivar/reactivar con confirmación, diálogo «Restablecer contraseña».

## Criterios de aceptación

- [ ] Duplicado de `username` → 409 "Ya existe un usuario con ese nombre de usuario".
- [ ] Tests del service: crear, duplicado, desactivar el último admin (rechazado), restablecer contraseña (queda el hash, nunca el texto plano).
- [ ] Un usuario no-ADMIN recibe 403 en todos los endpoints de usuarios.
- [ ] `pnpm run verify` en verde.

## Notas de cierre

**Hecho**
- API (`modules/users`):
  - Campos `fullName`, `username`, `email` (opcional), `role`, `status`. El DTO recorta el nombre, pasa el usuario a minúsculas (los teclados móviles ponen mayúscula inicial) y exige `^[a-z0-9._]{3,30}$`. Un correo vacío se guarda como `null`, que el índice único admite repetido.
  - Endpoints: `GET /users` (paginado: 10 por defecto, máximo 100; búsqueda por nombre o usuario; filtros `role` y `status` = `true | false | ALL`, Activos por defecto; orden por nombre), `GET /users/:id`, `POST /users` (con contraseña inicial), `PATCH /users/:id` (sin contraseña: un `password` en el body da 400 por el `ValidationPipe` con `forbidNonWhitelisted`), `POST /:id/deactivate`, `POST /:id/reactivate` y `POST /:id/reset-password` `{ password }` (mínimo 8, máximo 72 porque bcrypt ignora lo que pasa de 72 bytes).
  - Duplicados: decide el índice único. Un `P2002` se convierte en 409 «Ya existe un usuario con ese nombre de usuario» o «Ya existe un usuario con ese correo», según la columna que nombra el error. Se comprobó en vivo que el adaptador `pg` la nombra.
  - Reglas: nadie se desactiva a sí mismo («No puedes desactivar tu propio usuario»). Ni desactivar ni quitar el rol `ADMIN` puede dejar el sistema sin un administrador activo («Debe quedar al menos un administrador activo en el sistema»). Las dos dan 400, como pide `04-conventions.md` para reglas de negocio.
  - Contraseñas con bcrypt (12 rondas). El restablecimiento también pone en 0 los intentos fallidos y quita el bloqueo, para que el usuario entre en cuanto el admin le da la clave.
  - **La contraseña ya no sale en las respuestas.** Antes `toUserEntity` copiaba la fila completa de Prisma, así que crear, editar, desactivar y reactivar devolvían el hash. Ahora toda consulta usa un `select` sin `password`.
  - Auditoría: cada acción crea su fila en `UserAuditLog` (`USER_CREATED`, `USER_UPDATED` con los campos cambiados, `USER_DEACTIVATED`, `USER_REACTIVATED`, `USER_PASSWORD_RESET`). La fila se escribe como creación anidada en el mismo `create`/`update` del usuario, así que es atómica sin `$transaction`. Ningún `details` lleva la contraseña.
  - Se borraron el borrado físico (`DELETE /users/:id`, `GET /users/:id/can-hard-delete`) y `USERS_DELETE`.
- Cliente (`usuarios-page.tsx`, `modules/users`): tabla desde `md` y tarjetas en móvil; buscador; filtros de rol y de estado (Activos por defecto); «Nuevo usuario» y «Editar» en un diálogo con usuario, correo opcional, contraseña inicial (solo al crear) y rol; el 409 del servidor se muestra dentro del diálogo. «Desactivar» y «Reactivar» piden confirmación y el error del servidor sale en un toast. El diálogo «Restablecer contraseña» muestra un toast al terminar. Cada acción aparece según `can()`, y «Desactivar» no aparece en la fila del usuario con sesión iniciada. Esquema Zod con las mismas reglas que la API.

**Archivos principales**: `apps/api/src/modules/users/{users.service.ts,users.controller.ts,users.service.spec.ts,users.controller.spec.ts,dto/*.ts,entities/user.entity.ts,interfaces/user-filters.interface.ts}`, `apps/client/src/pages/usuarios-page.tsx`, `apps/client/src/modules/users/{components/users-table.tsx,components/user-form-dialog.tsx,components/reset-password-dialog.tsx,hooks/use-users.ts,types/api.ts,types/schema.ts,types/schema.test.ts}`.

**Fuera de `touches`, mínimo**
- `auth/permissions/permission-keys.ts`, `lib/permission-keys.ts` (cliente) y `role-permissions.map.spec.ts`: se **quitaron** `USERS_DELETE` y `LEGACY_ADMIN_ONLY`. Contradice la regla de solo agregar líneas en esos archivos, pero lo pide este ticket y lo dejó encargado T-003. La matriz por rol y el test espejo del cliente siguen en verde.
- `modules/inventory-movements/components/user-combobox.tsx`: una línea, `status: "ACTIVE"` → `status: "true"`, por el filtro nuevo.

**Decisiones menores**
- El filtro de estado usa `true | false | ALL` (`04-conventions.md`) en lugar de `ACTIVE | INACTIVE | ALL`. Antes, si se omitía, la API listaba todos; ahora lista solo activos.
- Un admin puede desactivar a otro admin mientras quede uno activo. El código viejo prohibía desactivar a cualquier admin; el ticket solo protege al propio usuario y al último admin activo.
- Contraseña: mínimo 8 caracteres al crear y al restablecer, como dice el ticket. Se quitó la exigencia previa de mayúscula y número, que el ticket no pide. Es fácil de volver a poner si el equipo la quiere.
- El nombre de usuario se puede editar, con la misma regla de unicidad. Las sesiones abiertas no se ven afectadas: el token se identifica por `sub` (id).
- La respuesta ya no incluye `failedAttempts` ni `lockoutUntil`: ninguna pantalla los usa.

**Verificación**
- `users.service.spec.ts` (23 tests): crear (queda el hash bcrypt, no el texto; auditoría; el `select` no pide `password`), usuario y correo duplicados → 409, desactivarse a sí mismo y desactivar al último admin → rechazado, quitar el rol `ADMIN` al último admin → rechazado (con otro admin activo sí se puede), restablecer contraseña (queda el hash, nunca el texto plano, ni en la auditoría; se quita el bloqueo), filtros y paginación del listado, 404.
- `users.controller.spec.ts`: SELLER, INVENTORY y BILLING reciben 403 en los 7 endpoints, con el `PermissionsGuard` y el `UserPermissionsService` reales; ADMIN pasa; no queda endpoint de borrado. Se comprobó que, si se quita `@RequirePermissions` de un endpoint, el test falla. También valida los DTO: formato de usuario, correo vacío → `null`, `password` prohibido en el PATCH, mínimo 8 al restablecer. Cliente: `schema.test.ts`.
- En vivo, contra un Postgres local desechable (`prisma dev`, ya borrado). Durante la prueba se retiró el symlink de `.env`, con un `.env` local sin datos de producción; el symlink está restaurado. Se corrieron `migrate deploy`, el seed y la API compilada. Todos los escenarios dieron el código esperado: 201 al crear (usuario en minúsculas, sin `password` en la respuesta), 409 por usuario y por correo repetidos, dos usuarios sin correo aceptados, 400 por usuario mal formado o contraseña corta, 400 por `password` en el PATCH, 409 al cambiar a un usuario tomado, `limit=500` → 400. Tras restablecer, la contraseña vieja falla y la nueva entra. Desactivarse a sí mismo → 400. Quitarse el rol siendo el único admin → 400. Con un segundo admin, desactivarlo y degradar al primero → 200, y el último que queda no puede degradarse → 400. Un usuario desactivado no inicia sesión. `DELETE` y `can-hard-delete` → 404. SELLER → 403 en los 7 endpoints. En la base hay una fila de auditoría por acción y los hashes son `$2a$12$…`.
- En el navegador a 375 px (ADMIN): tarjetas sin scroll horizontal, sin «Desactivar» en la propia fila, el 409 dentro del diálogo, error en línea por contraseña corta, restablecer con toast y desactivar con confirmación.
- `pnpm run verify` en verde: API 143 tests, cliente 53 tests.

**Pendientes**
- Un token emitido antes de desactivar a un usuario sigue sirviendo en `/api/auth/me` hasta que expira (24 h). No se tocó porque está fuera de `touches` y el cliente no llama a `/me`. Los endpoints con permisos ya le dan 403, porque los permisos se leen de la base. Para cerrarlo del todo, `JwtStrategy.validate` tendría que revisar el estado en la base (una consulta por petición) y devolver 401; el cliente cerraría la sesión. Lo mismo pasa con los tokens viejos después de restablecer una contraseña.
- La regla del último admin cuenta y luego escribe, sin bloqueo (`shortcut:` en `assertAnotherActiveAdmin`). Dos admins degradándose entre sí en el mismo instante podrían pasar los dos. Con dos propietarios es muy improbable.
- `user-combobox.tsx` (filtro de usuario en kardex) llama a `GET /users`, que pide `users:read`. INVENTORY tiene `inventory-movements:read` pero no `users:read`, así que el combo le devuelve 403. Es anterior a este ticket; T-016 debería usar otra fuente.
- Riesgo de T-002: en producción los usuarios del seed tienen la contraseña de desarrollo `Ayv12345`. Con este ticket desplegado, el admin ya puede cambiarlas desde «Restablecer contraseña».
- El ticket no implementa reglas `BR-…` (`03-business-rules.md` no tiene ninguna de usuarios).
