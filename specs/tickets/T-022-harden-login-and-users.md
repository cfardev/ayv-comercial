---
id: T-022
title: Limitar intentos de login por IP y hacer atómica la regla del último administrador
status: done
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

**Hecho**
- `POST /api/auth/login` con `@UseGuards(ThrottlerGuard, LocalAuthGuard)`: 10 peticiones por minuto por IP. La undécima da 429 «Demasiados intentos. Espera un minuto.» con `Retry-After`, y ese IP queda bloqueado 60 s. Cuentan también los logins correctos. El bloqueo por cuenta de T-004 (5 intentos, 15 min) no cambió.
- `app.set("trust proxy", 1)` en `main.ts`: `req.ip` es la última entrada de `X-Forwarded-For`, la que agrega el proxy de Railway. Lo que el cliente mande delante se ignora.
- El IP que se guarda en `LoginAttempt` y sale en los logs de login ahora es `req.ip`. Antes era la primera entrada de `X-Forwarded-For`, que el cliente puede inventar. Así el log muestra el mismo IP que cuenta el límite, y sirve para verificar en Railway (abajo).
- Regla del último administrador: `update` y `deactivate` corren en una `$transaction` que empieza con `SELECT pg_advisory_xact_lock(50001)`. La lectura del usuario, el conteo de admins activos y la escritura van después del lock, así que el segundo de dos admins que se degradan a la vez cuenta lo que dejó el primero y recibe 400 «Debe quedar al menos un administrador activo en el sistema». Se quitó el `shortcut:`. Crear y reactivar no toman el lock: solo suman admins. `update` toma el lock aunque no cambie el rol; el costo es despreciable y deja un solo camino.

**Archivos**: `apps/api/src/auth/auth.controller.ts`, `apps/api/src/main.ts`, `apps/api/src/modules/users/{users.service.ts,users.service.spec.ts,users.service.pg.spec.ts}`.

**Fuera de `touches`, mínimo**
- `apps/api/src/app.module.ts`: `errorMessage` del 429 y `limit` leído en cada petición de `LOGIN_THROTTLE_LIMIT` (10 si no está definido).
- `apps/api/src/auth/strategies/local.strategy.ts`: `req.ip` en lugar de la primera entrada de `X-Forwarded-For`, por la razón de arriba.
- `specs/qa/scripts/run-all.sh`: arranca la API con `LOGIN_THROTTLE_LIMIT=1000`. El QA de T-021 hace más de 10 logins por minuto desde 127.0.0.1; sin esto `integrity` y `perf` fallaban con 429 (comprobado).
- `.env.example`: documenta `LOGIN_THROTTLE_LIMIT`, comentada.
- `specs/qa/scripts/login-and-admin.sh` (nuevo): las dos verificaciones de este ticket sobre un Postgres desechable.

**Verificación**
- `pnpm run build && bash specs/qa/scripts/login-and-admin.sh` (Postgres 17.5 local en `127.0.0.1:54351`, `migrate deploy`, sin tocar producción):
  - `users.service.pg.spec.ts` con Postgres real: los dos únicos admins se degradan entre sí a la vez, y en otro caso se desactivan entre sí; 20 rondas cada uno. En todas pasa una sola operación, la otra da 400 con `LAST_ADMIN` y queda exactamente un admin activo. Con el lock quitado (mutación), los dos casos fallan en la primera ronda porque pasan las dos.
  - Throttle contra la API compilada y sembrada: 10 intentos desde 203.0.113.7 → 401; el undécimo, con `X-Forwarded-For: 1.2.3.4, 203.0.113.7`, → 429 con el mensaje en español; `admin` desde 198.51.100.9 en el mismo minuto → 200; los 10 logs «Login failed: user not found» llevan `"ip":"203.0.113.7"`. Sin `trust proxy` (mutación), el admin desde el otro IP recibe 429 y los logs dicen 127.0.0.1.
- `run-all.sh` sin navegadores (`QA_BROWSERS=" "`): e2e 44/44, permisos 11/11, integridad 16/16, rendimiento 12/12. El recorrido en navegador no se corrió.
- `pnpm run verify` en verde: API 344 tests y 2 omitidos (`users.service.pg.spec.ts` se omite sin `TEST_DATABASE_URL`), cliente 145.

**Cómo verificar en Railway después del deploy** (solo con un usuario inexistente, para no bloquear cuentas reales)
1. `curl -s https://ifconfig.me` → tu IP pública.
2. `curl -s -X POST https://<dominio>/api/auth/login -H 'content-type: application/json' -H 'x-forwarded-for: 1.2.3.4' -d '{"username":"qa.nadie","password":"x"}'` → 401.
3. En los logs del deploy, busca «Login failed: user not found» con `username` `qa.nadie` y mira `ip`:
   - Tu IP del paso 1: `trust proxy` 1 es correcto y el `1.2.3.4` falso se ignoró.
   - `1.2.3.4`: Railway reenvía el `X-Forwarded-For` del cliente sin agregar el suyo, así que cualquiera esquiva el límite. Pasar el tracker del throttler a `X-Real-IP`, que Railway documenta como el IP del cliente.
   - Un IP privado (10.x, 100.64.x) o de Railway: hay más de un salto. Subir `trust proxy` a 2 y repetir.
4. Repite el paso 2 once veces dentro de un minuto: el undécimo da 429 «Demasiados intentos. Espera un minuto.». En ese mismo minuto, desde otra red (datos del celular), sigue dando 401.

**Riesgos**
- El contador vive en la memoria de cada instancia. Con varias réplicas en Railway el límite real se multiplica, y un reinicio lo vacía. Con una instancia, como hoy, se cumple.
- Una oficina detrás de un mismo IP público comparte los 10 logins por minuto. Con pocos usuarios no debería notarse; si pasa, subir `LOGIN_THROTTLE_LIMIT` en Railway.
- Problema previo, no corregido: `run-all.sh` deja la API corriendo al terminar, porque guarda el PID del subshell y no el de `node`. Si se vuelve a correr en el mismo puerto, responde la API vieja.

**PREGUNTA: ¿cómo evita el QA de T-021 el límite de logins?**
- (a) Variable `LOGIN_THROTTLE_LIMIT` que solo `run-all.sh` sube. Elegida y recomendada: 2 líneas, sin tocar los scripts de prueba, y producción queda en 10.
- (b) Que los scripts manden un `X-Forwarded-For` distinto en cada login. No agrega nada a la API, pero toca `lib.mjs`, `perms.mjs` y `tour.mjs` (este último también lo toca T-024).
- (c) Esperar 60 s entre pasos de `run-all.sh`. Más lento, y el recorrido hace hasta 8 logins por navegador.

**Seguimiento del orquestador (tras el deploy):** en Railway, 12 logins fallidos con un `X-Forwarded-For` falso distinto cada uno dieron 401 las 12 veces: el proxy no agrega la IP real a `X-Forwarded-For`, así que con `trust proxy` 1 el cliente elegía su `req.ip` y esquivaba el límite. Se quitó `trust proxy` y `req.ip` sale de `X-Real-IP`, que pone el edge de Railway (`apps/api/src/common/utils/client-ip.ts`, con test). `specs/qa/scripts/login-and-admin.sh` ahora simula ese encabezado.
