---
id: T-023
title: Reporte de productos con la lista completa (menos vendidos en catálogos grandes)
status: todo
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

_(Las llena el trabajador.)_
