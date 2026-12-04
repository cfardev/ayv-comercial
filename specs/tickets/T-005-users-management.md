---
id: T-005
title: Gestión de usuarios (registrar, buscar, modificar, desactivar, restablecer contraseña)
status: todo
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

_(Las llena el trabajador.)_
