---
id: T-023
title: Reporte de productos con la lista completa (menos vendidos en catálogos grandes)
status: done
phase: 4
depends_on: [T-021]
parallel_safe: true
touches:
  - apps/api/src/modules/reports/ (dto, service, tests)
  - apps/client/src/modules/reports/ (definiciones, resultados, exportación)
  - docs/index.html (sección Reportes)
requirements: [RF-11]
---

## Objetivo

BR-RPT-01 pide los productos que más y menos se mueven, y «menos» incluye los activos con 0 ventas. Hoy la API corta en 20 filas (`limit` por defecto 20, máximo 100) y la UI no lo dice. En el QA final (T-021), con 1 001 productos, «Productos menos vendidos» mostró 20 de los cientos que no se vendieron en el año, y el PDF y el Excel salen con esas mismas 20 filas.

## Contexto (leer antes)

- `specs/qa-report.md`, sección «Pendientes convertidos en ticket».
- `apps/api/src/modules/reports/reports.service.ts` (`productMovement`, `DEFAULT_LIMIT = 20`).
- `apps/client/src/modules/reports/utils/report-definitions.ts` y `export-report.ts` (T-019).

## Alcance

**Incluye**
- La API acepta un `limit` mayor (p. ej. hasta 2 000) o `limit=all` para `product-movement`. El orden y la regla de 0 ventas no cambian.
- La pantalla muestra las primeras 20 filas con un aviso «Mostrando 20 de N» y un botón «Ver todos».
- Exportar a PDF, Excel e imprimir usan siempre la lista completa.

**No incluye**
- Paginación de los otros 3 reportes (sus filas son pocas: una por vendedor o por entrada del periodo).

## Criterios de aceptación

- [ ] Con más de 20 productos sin ventas, «Productos menos vendidos» indica el total y «Ver todos» los lista.
- [ ] El Excel de «menos vendidos» tiene una fila por producto activo.
- [ ] Test de la API con `limit` mayor que 100 y test del cliente para el aviso y la exportación completa.
- [ ] RNF-3: el reporte de 1 año con ~1 000 productos responde en < 2 s (hoy 17 ms con 20 filas).
- [ ] `pnpm run verify` en verde.

## Verificación

- `pnpm run verify`.
- `specs/qa/scripts/run-all.sh` (volumen de 1 000 productos) y revisar el reporte en `/reportes`.

## Notas de cierre

**Hecho**
- API: `limit` de `GET /api/reports/product-movement` acepta de 1 a 2000 o `all` (antes 1 a 100). Por defecto sigue en 20, así que quien no lo manda ve lo mismo que antes. `all` devuelve la lista entera: con `bottom`, cada producto activo, también los de 0 ventas. El orden y la regla de 0 ventas no cambian. La consulta tampoco: ya leía todos los productos y recortaba en memoria; ahora solo no recorta.
- Cliente: los dos reportes de productos piden `limit=all`. La pantalla muestra las primeras 20 filas (tabla y barras) y, arriba de la tabla, «Mostrando 20 de N. Exportar e imprimir incluyen todos.» con el botón «Ver todos». Al generar otro reporte o periodo vuelve a 20. Con 20 o menos no hay aviso ni botón.
- PDF, Excel e Imprimir ya usaban la tabla completa que trae el pedido; ahora esa tabla trae todos los productos. El recorte a 20 vive solo en la pantalla (`ReportResults`).
- `previewRows: 20` en la definición de los reportes de productos (`report-definitions.ts`): los otros 3 reportes no cambian (fuera de alcance).
- `docs/index.html`: la fila de `product-movement` documenta el nuevo `limit`.

**Archivos**: `apps/api/src/modules/reports/{dto/report-query.dto.ts,reports.service.ts,reports.service.spec.ts,reports.controller.spec.ts}`, `apps/client/src/modules/reports/{utils/report-definitions.ts,components/report-results.tsx,components/report-results.spec.tsx,hooks/use-report.spec.ts,utils/export-report.spec.ts}`, `docs/index.html`, `specs/qa/scripts/perf.mjs`.

**Fuera de `touches`**: solo `specs/qa/scripts/perf.mjs` (2 líneas): mide los reportes de productos con `limit=all`, que es lo que pide ahora la pantalla. Sin eso, RNF-3 seguiría midiendo 20 filas.

**Verificación**
- Tests nuevos: API +6, cliente +5.
  - «BR-RPT-01» servicio: con 1 500 productos, `limit: 150` da 150 filas y `limit: "all"` da 1 500, en el mismo orden (las 150 primeras coinciden).
  - «BR-RPT-01» validación: acepta `limit` 150, 2000 y `all`; rechaza 0, 2001, 2.5 y `todos`.
  - «BR-RPT-01» pantalla: con 45 productos se ven 20 filas y 20 barras y «Mostrando 20 de 45»; «Ver todos» muestra 45 y quita el aviso. Sin aviso ni botón con 1 producto.
  - «BR-RPT-01» exportación: «menos vendidos» con 450 productos sale con 450 filas en PDF, Excel e impresión.
  - `fetchReport`: la URL de los dos reportes de productos lleva `limit=all`.
- `pnpm run verify`: verde (API 350 tests, cliente 150).
- En vivo, Postgres 17.5 local desechable (embedded-postgres de `specs/qa/scripts`, puertos 54373/4373 para no chocar con otros trabajadores; nada contra producción): `migrate deploy`, seed, `perf-seed.sql` y 300 productos activos extra sin ventas (1 300 productos, 5 023 ventas). API compilada (`NODE_ENV=production`):
  - Filas (1 año): `bottom` sin `limit` → 20; `limit=150` → 150; `limit=all` → 1 300 (310 con 0 ventas, primero los de 0); `top&limit=all` → 990; `limit=2001` → 400 «El límite máximo es 2000, o all.».
  - RNF-3 (`perf.mjs`, 3 de calentamiento y 20 medidas, secuenciales): menos vendidos 1 año, lista completa, p50 19 ms / p95 25 ms; más vendidos p50 18 ms / p95 27 ms (antes 17 ms con 20 filas). La consulta es la misma; lo que se suma es serializar ~1 300 filas. Las 12 mediciones de `perf.mjs` pasan.
  - Pantalla (Chromium headless, admin): «Productos menos vendidos», 1 año → 20 filas y «Mostrando 20 de 1300. Exportar e imprimir incluyen todos.»; el Excel descargado tiene 1 300 filas de datos; «Ver todos» → 1 300 filas y sin aviso.
- No corrí `run-all.sh` completo: sus recorridos (`tour.mjs`) reescriben las capturas versionadas de `specs/qa/`. Usé una copia del script con los mismos pasos de base, API y `perf.mjs`.

**Observaciones (no son de este ticket)**
- `run-all.sh` guarda en `api.pid` el PID del subshell y no el de `node`, así que al terminar la API queda viva y el puerto ocupado. La siguiente corrida falla con `EADDRINUSE` y, sin avisar, mide contra la API vieja. En mi copia lo resolví con `pkill -P`.
- Desde un worktree bajo `.claude/`, la API compilada responde 404 a enlaces directos como `/login` (Express `sendFile` ignora rutas con un segmento que empieza con punto). `/` funciona y producción no se ve afectada. Para `tour.mjs` desde un worktree, hay que entrar por `/`.
