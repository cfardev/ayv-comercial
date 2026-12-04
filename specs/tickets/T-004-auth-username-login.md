---
id: T-004
title: Inicio y cierre de sesión con nombre de usuario
status: todo
phase: 1
depends_on: [T-003]
parallel_safe: true
touches:
  - apps/api/src/auth/
  - apps/client/src/pages/login-page.tsx
  - apps/client/src/modules/auth/
  - apps/client/src/lib/auth-context.tsx
requirements: [RF-1, RNF-4, D-09]
---

## Objetivo

Caso de uso «Autenticar usuario» (monografía tabla 7): iniciar sesión con `username` y contraseña y cerrar sesión.

## Contexto (leer antes)

- `specs/spec/00-overview.md` (D-09)
- `specs/spec/02-roles-permissions.md`
- Código actual: `LocalStrategy`, `AuthService`, `LoginRequestDto`, `login-page.tsx`

## Alcance

**Incluye**
- `LoginRequestDto` con `username` + `password`; `LocalStrategy` con `usernameField: "username"`.
- Mantener el bloqueo por intentos fallidos (`failedAttempts`, `lockoutUntil`, `LoginAttempt`) y el throttling existentes.
- Un usuario `INACTIVE` no puede entrar: "Usuario desactivado. Contacta al administrador."
- Credenciales incorrectas: un solo mensaje genérico, "Usuario o contraseña incorrectos" (no revelar cuál falló).
- La respuesta del login incluye `user { id, fullName, username, role, permissions }` y el token; `GET /api/auth/me` igual.
- Cliente: formulario con «Usuario» y «Contraseña», validación Zod, estados de carga y error; al entrar redirige a `/` con el menú de su rol; «Cerrar sesión» en el encabezado limpia la sesión y vuelve a `/login`.
- Si el usuario olvidó su contraseña: texto en la pantalla de login, "¿Olvidaste tu contraseña? Pide al administrador que la restablezca."

**Fuera de alcance**
- Restablecer la contraseña (T-005).

## Criterios de aceptación

- [ ] Login con `admin` (seed) funciona; con email ya no.
- [ ] Usuario inactivo → 401 con el mensaje de desactivado.
- [ ] Tests del service: credenciales válidas, contraseña incorrecta, usuario inactivo, usuario bloqueado.
- [ ] Logout vuelve a `/login` y un `GET /api/auth/me` posterior falla sin token.
- [ ] `pnpm run verify` en verde.

## Verificación

```bash
pnpm --filter @ayv-comercial/api test -- auth
pnpm run verify
```

## Notas de cierre

_(Las llena el trabajador.)_
