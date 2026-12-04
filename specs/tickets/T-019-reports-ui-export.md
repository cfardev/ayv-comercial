---
id: T-019
title: UI de reportes con exportación a PDF y Excel e impresión
status: todo
phase: 3
depends_on: [T-018]
parallel_safe: true
touches:
  - apps/client/src/modules/reports/ (nuevo)
  - apps/client/src/pages/reports-page.tsx (nuevo)
  - apps/client/src/App.tsx (ruta /reportes)
requirements: [RF-11, BR-RPT-04, RNF-2]
---

## Objetivo

Pantalla «Reportes» (monografía, figura E5 y actividad D7): elegir el reporte y el periodo, verlo y exportarlo.

## Contexto (leer antes)

- Monografía, tabla C4, Anexo D (figura D7)
- `specs/spec/03-business-rules.md` (BR-RPT-04)
- Exportación existente en `apps/client/src/modules/inventory-movements/utils` (reutilizar el patrón de jspdf, jspdf-autotable y xlsx)

## Alcance

**Incluye**
- `/reportes` (solo ADMIN): selector de reporte (Productos más vendidos / Productos menos vendidos / Ventas por vendedor / Retorno de inversión), rango de fechas con atajos (este mes, mes anterior, últimos 90 días), botón «Generar».
- Tabla de resultados y un gráfico de barras simple para los dos primeros reportes (sin agregar una librería de gráficos: SVG o barras CSS).
- «Exportar PDF», «Exportar Excel» e «Imprimir», con encabezado (nombre del reporte, periodo y fecha de generación).
- «Sin datos en el periodo seleccionado» cuando la lista viene vacía.
- Si las utilidades de exportación de movimientos sirven para cualquier tabla, extraerlas a `src/lib/export/` y reutilizarlas aquí y en movimientos.

## Criterios de aceptación

- [ ] Los 4 reportes se generan, exportan a PDF y Excel e imprimen con el usuario `admin`.
- [ ] Usable a 375 px (la tabla hace scroll interno o pasa a tarjetas).
- [ ] `pnpm run verify` en verde.

## Notas de cierre

_(Las llena el trabajador.)_
