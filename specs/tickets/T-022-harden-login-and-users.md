---
id: T-022
title: Limitar intentos de login por IP y hacer atómica la regla del último administrador
status: todo
phase: 4
depends_on: [T-021]
parallel_safe: true
touches:
  - apps/api/src/auth/auth.controller.ts
  - apps/api/src/main.ts
  - apps/api/src/modules/users/users.service.ts (+ spec)
requirements: [RNF-4, RF-1, RF-2]
---

## Objetivo

Cerrar dos pendientes de seguridad que el QA final (T-021) dejó abiertos porque necesitan verificarse en Railway o cambiar la forma de escribir en usuarios.

## Contexto (leer antes)

- `specs/qa-report.md`, sección «Pendientes convertidos en ticket».
- T-004, Notas de cierre: `ThrottlerModule` está registrado en `app.module.ts` (10 peticiones por minuto), pero ningún `ThrottlerGuard` lo aplica. Hoy solo protege el bloqueo por cuenta (5 intentos, 15 minutos).
- T-005, Notas de cierre: `assertAnotherActiveAdmin` en `users.service.ts` cuenta los administradores activos y después escribe, sin bloqueo (`shortcut:` en el código).

## Alcance

**Incluye**
- `POST /api/auth/login` con `ThrottlerGuard` (antes de `LocalAuthGuard`), para que un mismo IP no pruebe contraseñas sin límite contra varios usuarios.
- `app.set("trust proxy", 1)` en `main.ts`, para que `req.ip` sea el IP del cliente detrás del proxy de Railway y no el del proxy. Sin esto, todos los usuarios compartirían el mismo cupo de 10 intentos por minuto.
- La regla del último administrador (degradar o desactivar) dentro de una `$transaction` con `SELECT pg_advisory_xact_lock(<constante>)` al inicio, de modo que dos administradores que se degradan entre sí al mismo tiempo no queden ambos sin rol.
- Mensaje 429 en español («Demasiados intentos. Espera un minuto.»).

**No incluye**
- Cambiar el bloqueo por cuenta de T-004.

## Criterios de aceptación

- [ ] 11 logins desde el mismo IP en un minuto → el undécimo da 429; desde otro IP sigue entrando.
- [ ] En Railway, un log temporal (o la respuesta de una ruta de prueba local) confirma que `req.ip` es el IP del cliente y no el del proxy. Si Railway usa más de un salto, ajustar `trust proxy` a ese número.
- [ ] Test: dos degradaciones simultáneas de los dos únicos administradores → una pasa y la otra da 400 «último administrador» (con Postgres real o un mock que serialice el lock).
- [ ] `pnpm run verify` en verde.

## Verificación

- `pnpm run verify`.
- Login repetido con `curl` contra la API local; después de desplegar, el mismo intento contra producción solo con un usuario inexistente (no bloquea cuentas reales).

## Notas de cierre

_(Las llena el trabajador.)_
