---
id: T-004
title: Inicio y cierre de sesión con nombre de usuario
status: done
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

**Hecho**
- API: login por `username`. `LoginRequestDto { username, password }`, `LocalStrategy` con `usernameField: "username"` y búsqueda `findUnique({ where: { username } })`. El correo ya no sirve: un body con `email` da 401 y un correo en `username` da el mensaje genérico.
- Mensajes: contraseña incorrecta y usuario inexistente → 401 «Usuario o contraseña incorrectos». Usuario inactivo → 401 «Usuario desactivado. Contacta al administrador.» (antes 403 «Cuenta inactiva»).
- Bloqueo sin cambios: 5 intentos, 15 min, 403 «Cuenta bloqueada. Intenta en N minutos.». Cada intento sigue quedando en `LoginAttempt`.
- Login y `GET /api/auth/me` devuelven `user { id, fullName, username, role { name, slug }, permissions }`. El JWT lleva `username` en vez de `email`; `JwtStrategy` y `PermissionsGuard` siguen el cambio.
- Cliente: formulario «Usuario» / «Contraseña» con Zod (`username` con trim; «Ingresa tu usuario», «Ingresa tu contraseña»), estado «Iniciando...» y el error de la API en un `role="alert"`. El campo usuario apaga la mayúscula automática y el autocorrector, porque los teclados móviles convierten `admin` en `Admin`. Al entrar siempre va a `/`. Se borró el mapa de redirección por rol: comparaba `role.name` (la etiqueta en español) con slugs y nunca aplicaba. El texto de contraseña olvidada está en `login-page.tsx`.
- Logout: botón «Cerrar sesión» en el encabezado (solo icono por debajo de 640 px, con `aria-label`). `logout()` además vacía la caché de TanStack Query, para que el siguiente usuario del mismo navegador no vea datos del anterior (RNF-4).

**Archivos principales**: `apps/api/src/auth/{auth.service.ts,auth.service.spec.ts,auth.controller.ts}`, `apps/api/src/auth/dto/{login-request,login-response}.dto.ts`, `apps/api/src/auth/strategies/{local,jwt}.strategy.ts`, `apps/api/src/auth/guards/permissions.guard.ts`, `apps/client/src/modules/auth/{auth-flow.test.tsx,components/login-form.tsx,hooks/use-login.ts,types/schema.ts}`, `apps/client/src/lib/auth-context.tsx`, `apps/client/src/pages/login-page.tsx`.

**Fuera de `touches`, mínimo**
- `apps/client/src/layouts/dashboard-layout.tsx`: 12 líneas, todas agregadas (import de `Button`, `useAuth()` en `DashboardLayout` y el botón del encabezado). La opción «Cerrar sesion» del pie del menú se queda por la regla de solo agregar líneas. Quien reordene el encabezado (T-017) puede quitarla o corregirle la tilde.

**Decisiones menores**
- El estado inactivo se revisa después de la contraseña. Solo quien la conoce se entera de que la cuenta está desactivada; con contraseña incorrecta recibe el mensaje genérico. El bloqueo se sigue revisando antes de la contraseña, para que no se pueda seguir probando contraseñas.
- `role` sigue siendo `{ name, slug }`: lo usan el menú y `can()`.

**Verificación**
- `pnpm --filter @ayv-comercial/api test -- auth`: 10 tests de `AuthService`. Cubren credenciales válidas (y el reinicio de intentos), contraseña incorrecta (cuenta el intento), bloqueo en el quinto fallo, usuario inexistente con el mismo mensaje, inactivo (401 y mensaje), inactivo con contraseña incorrecta (genérico), bloqueado (403 aun con la contraseña correcta), y la forma de login y de `getMe`, con `username` también en el token.
- Cliente, `modules/auth/auth-flow.test.tsx`, que monta `App` real: el login manda `{ username, password }` y llega a `/` con el menú del rol; el error de la API se muestra; sin usuario no se llama a la API; está el texto de contraseña olvidada; el logout desde el encabezado lleva a `/login`, vacía `localStorage` y el siguiente `authFetch("/api/auth/me")` sale sin `Authorization`. Si se quita el borrado de la sesión o se cambia la redirección, el test falla.
- En vivo, contra un Postgres local desechable (`prisma dev`, ya borrado). Se retiró el symlink de `.env` durante la prueba para que nada pudiera llegar a Railway. `migrate deploy`, seed y la API compilada:
  - `admin` / `Ayv12345` → 200 con `username`, 44 permisos y token. `/me` con ese token → 200, misma forma.
  - `{"email":"admin@ayv.test"}` → 401. `admin@ayv.test` como usuario → 401 genérico.
  - Contraseña incorrecta o usuario inexistente → 401 «Usuario o contraseña incorrectos».
  - `inventario` desactivado → 401 «Usuario desactivado. Contacta al administrador.». Con contraseña incorrecta → genérico.
  - 5 fallos de `facturador` → el sexto intento, con la contraseña correcta, da 403 «Cuenta bloqueada. Intenta en 15 minutos.».
  - `/me` sin token → 401.
- `pnpm run verify` en verde: API 31 tests, cliente 33 tests.

**Pendientes**
- Throttling: `ThrottlerModule` está registrado, pero ningún `ThrottlerGuard` lo aplica, así que hoy no limita nada. Se dejó igual. Para limitar el login basta `@UseGuards(ThrottlerGuard)` en `POST /auth/login`.
- Un token emitido antes de desactivar a un usuario sirve hasta que expira (24 h), porque `JwtStrategy` no revisa el estado. Sus permisos ya salen vacíos para inactivos, así que todo endpoint con `@RequirePermissions` le da 403, pero `/me` responde. Lo puede cerrar T-005 si hace falta.
- Las interfaces locales de `req.user` en `brands`, `products`, `inventory-stock` y `users` todavía declaran `email: string`. Nadie lo lee; se dejaron para no salir del alcance. El fixture de `protected-route.test.tsx` también usa `email` (no está tipado y no afecta).
- Las sesiones guardadas antes del despliegue tienen `email` y no `username` en `localStorage`. La UI todavía no lee `username`, así que no se nota.
