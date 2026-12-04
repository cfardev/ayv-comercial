---
id: T-021
title: QA final contra RF y RNF (permisos, móvil, rendimiento, integridad)
status: done
phase: 4
depends_on: [T-001, T-002, T-003, T-004, T-005, T-006, T-007, T-008, T-009, T-010, T-011, T-012, T-013, T-014, T-015, T-016, T-017, T-018, T-019, T-020]
parallel_safe: false
touches:
  - specs/qa-report.md (nuevo)
  - correcciones puntuales donde haga falta
requirements: [RF-1..12, RNF-1..9]
---

## Objetivo

Comprobar de punta a punta que el sistema cumple la monografía y dejar un informe. Las correcciones pequeñas se hacen aquí; las grandes se convierten en tickets nuevos (`T-022+`) que el orquestador agrega al tablero.

## Contexto (leer antes)

- `specs/spec/*` completo
- Monografía 7.7 (RF/RNF) y casos de uso

## Alcance

**Incluye**
- **Permisos**: con cada uno de los 4 usuarios, recorrer el menú y probar por API que los endpoints fuera de su columna devuelven 403. Buscar fugas de costo: `grep` de `cost`/`unitCost` en las respuestas de endpoints accesibles por SELLER, INVENTORY y BILLING.
- **Flujos de punta a punta** (contra una base de prueba, nunca la de producción): entrada → existencias → venta normal → factura; venta con descuento alto → rechazo → corrección → autorización → factura; alerta de stock bajo tras una venta; reportes del periodo.
- **Integridad (RNF-6)**: forzar un error a mitad de una venta y de una factura y comprobar que no quedan estados parciales.
- **Móvil (RNF-2)**: cada pantalla a 375 px sin scroll horizontal; capturas en el informe.
- **Rendimiento (RNF-3)**: con ~1 000 productos y ~5 000 ventas generados en una base de prueba, medir la búsqueda de productos, el registro de una venta y la emisión de una factura (< 2 s).
- **Compatibilidad (RNF-8)**: Chrome, Firefox y Edge (al menos humo).
- Informe en `specs/qa-report.md`: una tabla RF/RNF → evidencia → OK / falla → ticket.

## Criterios de aceptación

- [ ] Informe completo; cada RF y RNF con su evidencia.
- [ ] Cero fugas de costo y cero endpoints sin guard de permiso.
- [ ] Lo que no se corrigió está como ticket nuevo en el tablero.
- [ ] `pnpm run verify` en verde.

## Notas de cierre

- Informe: `specs/qa-report.md`, con capturas en `specs/qa/` y la salida de la última corrida en `specs/qa/run-all.log`. Todo se probó contra un PostgreSQL 17.5 local desechable (`127.0.0.1:54350`); los scripts se niegan a correr si la URL contiene `rlwy`/`railway` o no es local. No se escribió nada en producción.
- Scripts que se pueden volver a correr en `specs/qa/scripts/` (`run-all.sh`: crea la base, migra, siembra, arranca la API compilada, corre `e2e`, `perms`, `integrity`, `perf` y `tour` en Chromium, Chrome y Firefox, y apaga todo). Edge 158 se probó a mano (humo), porque corre en Windows.
- Resultado: e2e 44/44, permisos 11/11 (256 combinaciones rol × endpoint, 0 fugas de costo), integridad 16/16, rendimiento 12/12 (p95 máximo 225 ms, ROI de un año), recorrido móvil 38/38 por navegador.
- **Defecto crítico corregido**: el header `uploadthing-hook: callback|error` saltaba `JwtAuthGuard` y `PermissionsGuard` en **todos** los endpoints (65 abiertos sin token). Ahora solo vale en `/api/uploadthing` (`apps/api/src/auth/utils/is-uploadthing-hook-request.ts` + los 2 guards + spec). Producción sigue expuesta hasta que esto se despliegue.
- Otras correcciones: P2002 → 409 y mensaje genérico en los 500 de producción (`catch-everything.filter.ts` + spec); `/api/auth/me` da 401 a un usuario desactivado (`auth.service.ts` + spec); formulario de cliente empresa (`customer-form.tsx` + test); Enter en los 5 buscadores con búsqueda en el servidor (`hooks/use-command-value.ts` + test); confirmación antes de «Autorizar» (`sales-authorizations-page.tsx`); las ediciones de cliente y proveedor sobreviven a una recarga (`useCustomer`/`useSupplier`); el kardex incluye productos desactivados (`use-inventory-movements.ts` + test); `CLIENT_DIST_PATH` apunta a `apps/client/dist` (`pnpm start` local no servía el cliente); `.env.example` en el puerto 5433; `docs/index.html` al día con estos cambios.
- Tickets nuevos (el orquestador los agrega al tablero): T-022 (ThrottlerGuard en el login con `trust proxy` y regla del último admin atómica), T-023 (reporte de productos con la lista completa), T-024 (bundle con `React.lazy`, build local en modo desarrollo, 401 de UploadThing en consola).
- No es un defecto: el «—» en el PDF de jsPDF (sale como `0x97` en WinAnsiEncoding, que es el «—»).
- Riesgos: producción conserva los usuarios del seed con `Ayv12345` (publicada en el `README.md`); conviene cambiarlas. Hasta desplegar, revisar en los logs de Railway peticiones con `uploadthing-hook` fuera de `/api/uploadthing`.
- Pregunta abierta: RNF-7 no está descrito en `specs/` (la tabla de `00-overview.md` salta de RNF-6 a RNF-9), así que no se evaluó.
- `pnpm run verify` en verde: API 344 tests, cliente 145.
