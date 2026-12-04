---
id: T-015
title: UI de facturación — generar, buscar e imprimir facturas
status: todo
phase: 2
depends_on: [T-014]
parallel_safe: true
touches:
  - apps/client/src/modules/invoices/ (nuevo)
  - apps/client/src/pages/invoice*.tsx (nuevas)
  - apps/client/src/App.tsx (rutas /facturacion*)
requirements: [RF-9, RNF-1, RNF-2]
---

## Objetivo

Pantalla «Generar factura» (monografía, figura 36) y la impresión de facturas para persona natural y empresa.

## Contexto (leer antes)

- Monografía, tabla 10, figura 36 (presentación), figura 32 (navegación), proceso 7.6.3
- `specs/spec/03-business-rules.md` (BR-FAC-05, BR-FAC-06, BR-FAC-07)

## Alcance

**Incluye**
- `/facturacion`: dos pestañas, «Por facturar» (ventas confirmadas) y «Emitidas» (búsqueda por número, cliente o fecha).
- «Generar factura»: muestra la venta y los datos del cliente; si es empresa sin RUC, lo avisa con un enlace para editar el cliente; «Emitir» con confirmación ("La factura no podrá anularse"). Al emitir, abre la vista de impresión.
- `/facturacion/:id`: vista de impresión con encabezado de A&V Comercial (nombre, dirección y teléfono en una constante configurable), número `000001`, fecha, bloque del cliente según el tipo, tabla de líneas con la garantía en meses, subtotal, IVA 15 %, total y vendedor. Estilos `@media print` (tamaño carta, sin menú). Botón «Imprimir» (`window.print()`) y «Descargar PDF» (jspdf, ya instalado).
- Usable en móvil (la vista de impresión se puede compartir como PDF desde el teléfono).

## Criterios de aceptación

- [ ] Con `facturador`: factura una venta confirmada, imprime, y la venta desaparece de «Por facturar».
- [ ] La impresión de empresa muestra razón social y RUC; la de persona natural, nombre y cédula (si tiene).
- [ ] No hay acciones de editar ni anular en ninguna pantalla.
- [ ] `pnpm run verify` en verde.

## Notas de cierre

_(Las llena el trabajador.)_
