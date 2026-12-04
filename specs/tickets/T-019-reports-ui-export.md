---
id: T-019
title: UI de reportes con exportación a PDF y Excel e impresión
status: done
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

**Hecho**
- `/reportes` (solo ADMIN: la ruta ya la protegía `nav-items.ts` con `reports:read`; solo se agregó la ruta en `App.tsx`, 2 líneas). Selector de reporte (Productos más vendidos / menos vendidos / Ventas por vendedor / Retorno de inversión), «Desde» y «Hasta», atajos «Este mes», «Mes anterior» y «Últimos 90 días» (el activo queda marcado) y «Generar». No se pide nada a la API hasta presionar «Generar»; si se repite el mismo pedido, se vuelve a consultar.
- «Hoy» y los atajos se calculan en hora de Nicaragua (D-16), no en la del navegador. «Últimos 90 días» cuenta hoy como uno de los 90. Las fechas de entrada y de recuperación del ROI se muestran como su día en Nicaragua.
- Resultados con el nombre del reporte y el periodo que se generó (cambiar el selector no cambia lo que se ve hasta generar de nuevo). Tabla para los 4 reportes; barras CSS de unidades vendidas para los dos de productos (sin librería de gráficos).
- ROI (BR-RPT-03): con `recoveredAt` en `null`, «Recuperada el» dice «No recuperado» y «Días» dice «-»; el % recuperado se muestra siempre.
- «Exportar PDF», «Exportar Excel» e «Imprimir» (BR-RPT-04), con encabezado: nombre del reporte, periodo y «Generado el …» (hora en que llegaron los datos). Deshabilitados hasta que hay filas. «Imprimir» abre el mismo PDF en otra pestaña con el diálogo de impresión (`autoPrint` de jsPDF), así lo impreso es idéntico al PDF.
- Excel: los montos, unidades y % van como números (se pueden sumar); en pantalla y en el PDF los montos salen con `formatMoney` (C$).
- Sin filas: «Sin datos en el periodo seleccionado». Periodo inválido (falta una fecha o «Desde» > «Hasta»): «Generar» deshabilitado y aviso. Error de la API: se muestra su mensaje.
- Exportación compartida extraída a `src/lib/export/export-table.ts` (`exportTableToPdf`, `printTable`, `exportRowsToExcel`) y reutilizada aquí y en movimientos. La salida de movimientos no cambia (mismas columnas, archivo, título y estilos); sus tests pasan sin tocarlos.
- Un solo registro (`REPORTS` en `report-definitions.ts`) define por reporte el endpoint, las columnas y la barra. De ahí salen la tabla en pantalla, el PDF, la impresión y el Excel, así que no pueden divergir.

**Archivos**: nuevos `apps/client/src/lib/export/export-table.ts`, `apps/client/src/modules/reports/{types/api.ts,utils/report-definitions.ts,utils/report-period.ts,utils/export-report.ts,hooks/use-report.ts,components/report-results.tsx}`, `apps/client/src/pages/reports-page.tsx` y 4 specs. Modificados: `apps/client/src/App.tsx` (2 líneas) y `apps/client/src/modules/inventory-movements/utils/export-movements.ts` (usa la librería compartida; el ticket pide esta extracción).

**Fuera de `touches`**: solo `export-movements.ts`, por la extracción que pide el Alcance.

**Decisiones menores**
- Tabla con scroll interno a 375 px (el `Table` de shadcn ya lo trae) en lugar de tarjetas: con 5 a 8 columnas numéricas, las tarjetas no ayudan a comparar filas.
- «Días» sin recuperar usa «-» ASCII: la fuente estándar de jsPDF descarta lo que está fuera de Latin-1 y «—» salía vacío en el PDF (visto en el PDF real).
- Sin selector de producto para el ROI (`productId`) ni de `limit` para productos (queda el de la API, 20): el ticket no los pide.

**Verificación**
- Tests nuevos del cliente: +28.
  - «BR-RPT-04» (×12): cada uno de los 4 reportes va a PDF, Excel e impresión con nombre, periodo y fecha de generación; la impresión abre el PDF con `autoPrint` y no descarga. Montos C$ en PDF y números en Excel.
  - «BR-RPT-03»: una entrada sin `recoveredAt` sale como «No recuperado» con su %.
  - «BR-RPT-04» (pantalla): periodo vacío → «Sin datos en el periodo seleccionado» y sin tabla. Tabla y barras de productos (100 % y 25 %); sin gráfico en ventas por vendedor.
  - D-16: «hoy» en Managua (03:00 UTC del 5/12 es el 4/12). Atajos: este mes, mes anterior a través de enero y de febrero bisiesto, 90 días.
  - `fetchReport`: la URL de cada uno de los 4 reportes, filas de la API → tabla, y el mensaje de error de la API.
- En vivo, contra un Postgres local desechable (`prisma dev -n t019-reports`, ya borrado; sin `.env` en el worktree, sin `prisma:seed`; `migrate deploy` y un script propio de datos con guarda de `localhost`). API compilada y Vite con proxy; login real como `admin`:
  - Los 4 reportes generados en pantalla con los valores de la API: más vendidos (Refrigeradora 7 / C$1,050.00, Cocina 2 / C$700.00), menos vendidos (Abanico 0 primero, barra 0 %), por vendedor (Ana 1 / C$1,050.00; Luis 1 / C$800.00 − C$100.00 = C$700.00), ROI (entrada del 2/12 «No recuperado» 90.91 %; la del 20/11 recuperada el 3 dic 2026 en 13 días, 150.00 %). «Mes anterior» trae solo la del 20/11.
  - Para cada uno de los 4 se capturaron en la página los archivos reales (descarga interceptada) y se leyeron: el PDF y el PDF de impresión tienen el encabezado y las mismas filas que la pantalla (el de impresión, además, la acción `/N /Print`); el Excel tiene las 3 líneas de encabezado, una fila vacía, las columnas y los montos como números.
  - Periodo 01/01/2025–31/01/2025: «Sin datos en el periodo seleccionado» y los 3 botones de exportación deshabilitados. «Desde» > «Hasta»: «Generar» deshabilitado con aviso.
  - 375 px (emulación móvil): sin scroll horizontal de la página (`scrollWidth` 375); la tabla hace scroll interno (309 px visibles de 783).
- `pnpm run verify` en verde: API 337 tests, cliente 123.

**Pendientes**
- En el PDF de movimientos (base, no tocado), el «—» del subtítulo probablemente sale vacío por la misma limitación de la fuente de jsPDF (inferido; no lo verifiqué en ese PDF).
- T-020: documentar la pantalla `/reportes` y que «Imprimir» abre el PDF.
- Sin migraciones ni comandos de base pendientes.
