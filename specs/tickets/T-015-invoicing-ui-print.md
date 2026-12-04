---
id: T-015
title: UI de facturación — generar, buscar e imprimir facturas
status: done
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

**Hecho**
- Módulo `modules/invoices/` en el cliente; copia los patrones de `modules/sales/` (T-013):
  - `types/api.ts`: espejo de `InvoiceEntity` y `PendingInvoiceEntity` de la API (dinero como string).
  - `utils/invoice-format.ts`: la lógica que comparten la pantalla, el diálogo y el PDF. `COMPANY_INFO` (encabezado configurable), `customerFields` (BR-FAC-07: empresa → razón social y RUC; persona natural → nombre y cédula solo si tiene; las dos con teléfono y dirección si hay), `isMissingRuc` (BR-FAC-03, con `trim` como la API), `formatWarranty` (BR-FAC-05) y `formatTaxRate`.
  - `hooks/use-invoices.ts`: `usePendingInvoices`, `useInvoices`, `useInvoice` y `useCreateInvoice`. Al emitir (y también ante un error) invalida `["invoices"]` y `["sales"]`. Las pendientes usan `staleTime: 0` porque traen los datos actuales del cliente, que se editan en otra pantalla (el RUC que faltaba).
  - `utils/invoice-pdf.ts`: «Descargar PDF» con jspdf + jspdf-autotable, tamaño carta, el mismo contenido que la vista de impresión. Las direcciones largas se parten en varias líneas y los totales pasan a otra página si la tabla llega al final.
  - Componentes: `InvoiceDocument` (la hoja), `GenerateInvoiceDialog`, `PendingInvoicesTab` e `IssuedInvoicesTab`.
- `/facturacion` (`invoices-page.tsx`): pestañas «Por facturar» (solo con `invoices:create`) y «Emitidas».
  - «Por facturar»: ventas confirmadas, las más antiguas primero, con búsqueda por cliente o vendedor. Cada tarjeta muestra el total con IVA y el aviso «Falta el RUC del cliente» si aplica.
  - «Emitidas»: búsqueda por número (`12` o `000012`; solo dígitos, y `0` no filtra), por cliente, RUC o cédula, y por fechas (la API las lee en hora de Nicaragua, D-16). Tarjetas en móvil y tabla desde `md`, con «Ver e imprimir».
- «Generar factura» (diálogo): cliente según su tipo, líneas con garantía, subtotal, IVA 15 % y total, tal como saldrían en la factura.
  - Empresa sin RUC: aviso «Datos del cliente incompletos: falta el RUC», botón «Editar cliente» y «Emitir factura» deshabilitado.
  - «Emitir factura» pide confirmación («La factura no podrá anularse ni editarse.»). Después hace `POST`, muestra el toast «Factura 000001 emitida» y abre `/facturacion/:id`. Un 409 o un 422 muestra el mensaje de la API en el diálogo y refresca la lista.
- `/facturacion/:id` (`invoice-print-page.tsx`):
  - Contenido: encabezado de A&V Comercial, «N.º 000001», fecha y bloque del cliente; líneas (código, producto, cantidad, precio, descuento, subtotal, garantía) en tabla desde `md` y al imprimir, y en tarjetas en móvil; al final subtotal, IVA 15 %, total y vendedor.
  - Botones «Volver a facturación», «Descargar PDF» e «Imprimir» (`window.print()`).
  - `@media print`: `@page { size: letter }`, sin botones y sin menú.
- `App.tsx`: 2 imports y 2 rutas: `facturacion` dentro del layout, y `/facturacion/:id` fuera de él con su propio `ProtectedRoute`. El permiso sigue saliendo de `nav-items.ts` (`invoices:read`).
- Ninguna pantalla tiene acciones para editar ni anular (BR-FAC-06).

**Fuera de `touches`**: nada. Además del código, solo este archivo. `invoice-print-page.test.tsx` cae en `pages/invoice*.tsx`.

**Decisiones menores**
- La vista de impresión se monta **fuera** de `DashboardLayout`. El layout usa `h-svh` + `overflow-hidden` con un `main` que hace scroll, y al imprimir se recortaría a una página. Sin el layout se imprime completa y sin menú, y `dashboard-layout.tsx` queda intacto.
- La hoja usa colores claros fijos (`bg-white`, `text-neutral-*`). Con el tema oscuro el texto saldría casi blanco sobre el papel.
- «Editar cliente» manda el cliente en el `state` del router, porque `cliente-edit-page.tsx` (T-006) lo lee de ahí y sin él redirige a `/clientes`. Al guardar, esa página vuelve a `/clientes`, no a Facturación.
- Las líneas no traen `id` y un producto puede repetirse (una línea por bodega), así que la `key` es el índice.
- No hay combobox: el cliente se busca con un input de texto, así que no aplica el problema de Enter visto en T-013.

**Verificación**
- Tests nuevos del cliente: +19.
  - `invoice-format.test.ts` (7): BR-FAC-03, -04, -05 y -07.
  - `invoice-document.test.tsx` (4): BR-FAC-06 y -07.
  - `invoice-pdf.test.ts` (3): BR-FAC-07 y salto de página.
  - `generate-invoice-dialog.test.tsx` (4): BR-FAC-03 (aviso, enlace que abre el formulario de edición y botón deshabilitado), BR-FAC-06 (confirmación, `POST`, invalidación de `["invoices"]` y `["sales"]`, navegación a la vista de impresión) y el mensaje del 409.
  - `invoice-print-page.test.tsx` (1): BR-FAC-06, solo hay «Volver», «Descargar PDF» e «Imprimir», e «Imprimir» llama a `window.print`.
  - Mutación comprobada: si se quita `["sales"]` de la invalidación, falla el test del diálogo.
- En vivo contra un Postgres local desechable (`prisma dev -n t015-invoices`, ya detenido y borrado), con `migrate deploy` y datos propios por SQL. No se corrió `prisma:seed`. API compilada + Vite, con el usuario `facturador` a 375 px:
  - empresa sin RUC: aviso y «Emitir factura» deshabilitado. «Editar cliente» abre el formulario; se agregó el RUC y desapareció el aviso.
  - empresa con 3 líneas (la refrigeradora en las dos bodegas): factura `000001`, total C$35,846.08. Al volver, la venta ya no está en «Por facturar».
  - persona natural con cédula → `000002`, IVA de 1234.30 = 185.15; sin cédula → `000003`, sin fila de cédula.
  - 409: con el diálogo abierto, la venta se facturó por la API → mensaje «La venta no existe, no está confirmada o ya fue facturada.» y la lista quedó vacía.
  - «Emitidas»: `0002a` → `0002` → solo `000002`; `J031` → las 2 empresas; `001-010190` → María; hoy → 4, mañana → 0. Tabla a 1280 px.
  - `document.documentElement.scrollWidth` = 375 en la vista de impresión.
  - Impresión con el motor de Chrome (puppeteer `page.pdf`, medio print) con el tema claro y con el oscuro: el mismo PDF carta, hoja blanca, texto oscuro, sin botones ni menú.
  - «Descargar PDF» en Chrome headless → `factura-000001.pdf` con encabezado, cliente, tabla con garantía y totales, sin errores en la página.
- `pnpm run verify` en verde: API 337 tests y cliente 114.

**Pendientes**
- Bug de T-006, fuera de alcance: al editar un cliente **empresa**, `CustomerForm` muestra el tipo vacío y los campos de persona natural («Nombre completo», «Cédula»). Pasa igual entrando desde `/clientes`. Hay que volver a elegir «Empresa» para que aparezca el campo RUC. Afecta el flujo «falta el RUC → Editar cliente». Probable causa: `form.watch("type")` no se actualiza después del `form.reset` del efecto. Va en un ticket aparte sobre `modules/customers`.
- T-020: nada nuevo en la API.

**PREGUNTA**: ¿qué dirección y teléfono van en el encabezado de la factura? Hoy `COMPANY_INFO` en `modules/invoices/utils/invoice-format.ts` dice «Managua, Nicaragua» y «0000-0000» (de relleno).
- A (recomendada): el usuario da los datos reales y se cambia la constante (1 línea).
- B: dejar solo el nombre y quitar dirección y teléfono hasta tenerlos.
