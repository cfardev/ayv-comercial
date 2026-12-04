---
id: T-013
title: UI de ventas — nueva venta, listado, detalle y reenvío tras rechazo
status: done
phase: 2
depends_on: [T-011]
parallel_safe: true
touches:
  - apps/client/src/modules/sales/ (excepto authorization/)
  - apps/client/src/pages/sales-*.tsx (nuevas, excepto authorizations)
  - apps/client/src/App.tsx (rutas /ventas, /ventas/nueva, /ventas/:id)
requirements: [RF-7, RF-8, RNF-1, RNF-2, RNF-3]
---

## Objetivo

Pantalla «Nueva venta» (monografía, figura 35) y la consulta de ventas, pensadas para usarse en el teléfono del vendedor.

## Contexto (leer antes)

- Monografía, tabla 9, figura 35 (presentación), figura 31 (navegación)
- `specs/spec/03-business-rules.md` (BR-SAL-02, BR-SAL-03, BR-SAL-04, BR-SAL-09)
- `specs/spec/05-ui.md`
- API de T-011; búsqueda de clientes de T-006; existencias de T-009

## Alcance

**Incluye**
- `/ventas/nueva`:
  1. Cliente: buscador (nombre, cédula, RUC o teléfono) con «Nuevo cliente» en un diálogo (reutiliza el formulario de T-006).
  2. Productos: buscador que muestra el precio y las existencias por bodega; al agregar se elige la bodega (por defecto la que tenga más) y la cantidad (no más que lo disponible).
  3. Descuento por unidad en cada línea; aviso en línea cuando la línea requiere autorización (misma función que la API: copia la lógica pura de T-011 al cliente o compártela, sin duplicar reglas a mano).
  4. Resumen: subtotal, descuento, total, IVA 15 % estimado y total a pagar.
  5. Dirección de envío opcional (precargada con la del cliente).
  6. «Registrar venta» → confirmación: "Venta confirmada" o "Venta enviada a autorización".
- `/ventas`: listado paginado con filtros (cliente, vendedor —solo ADMIN—, fechas, estado; badges de estado) y tarjetas en móvil.
- `/ventas/:id`: detalle; si está `IN_PROGRESS` y es mía (o soy ADMIN), muestra el motivo de rechazo y «Corregir y reenviar» (reabre el formulario precargado → `PUT`).
- Usable a 375 px.

## Criterios de aceptación

- [ ] Tests de la lógica de totales y de autorización en el cliente (o test de que se usa la función compartida).
- [ ] El flujo completo funciona con el usuario `vendedor`: venta normal → confirmada; venta con descuento de 150 → pendiente; tras el rechazo, corregir → confirmada.
- [ ] Sin scroll horizontal a 375 px en `/ventas/nueva`.
- [ ] `pnpm run verify` en verde.

## Notas de cierre

**Hecho**
- Módulo `modules/sales/` en el cliente (sin tocar `authorization/`, que es de T-012):
  - `utils/sale-rules.ts`: copia de las reglas puras de la API (`apps/api/src/modules/sales/sale-rules.ts`) en centavos enteros, sin `Prisma.Decimal`: `authorizationReasons` (BR-SAL-03 con D-15: el mayoreo suma las unidades del mismo producto entre líneas), `requiresAuthorization`, `saleTotals` (BR-SAL-04) y `estimatedTax` (IVA 15 % estimado, half-up). Centavos × unidades enteras es exacto, así que solo el IVA redondea. `sale-rules.test.ts` repite uno a uno los casos de `sale-rules.spec.ts` de la API para que las dos copias no se separen.
  - `types/schema.ts` (Zod): cliente obligatorio, al menos una línea, cantidad entera ≥ 1 y no mayor que lo disponible en la bodega elegida («Solo hay N en esta bodega»), descuento con hasta 2 decimales y no mayor que el precio (BR-SAL-02), el mismo producto con la misma bodega en dos líneas se marca (la API da 400), y una venta con envío necesita dirección (BR-SAL-09).
  - `hooks/use-sales.ts`: listado, detalle, `POST` y `PUT`. Al registrar o reenviar invalida `["sales"]`, `stockQueryKeyRoot`, `["products"]`, `["inventory-movements"]` y `alertsQueryKeyRoot`. También `useCustomerSearch` (`GET /api/customers/search`) y `useStockItems` (`GET /api/stock/:id`, para reabrir una venta rechazada con el precio y las existencias de hoy).
  - Componentes: `SaleForm`, `CustomerPicker`, `NewCustomerDialog` (reutiliza `CustomerForm` de T-006), `ProductPicker` (busca en `GET /api/stock`: precio y existencias por bodega; los productos sin existencias salen deshabilitados), `SaleStatusBadge` y `SaleTotals`.
- `/ventas/nueva` (`sales-create-page.tsx`): cliente con buscador y «Nuevo cliente» en un diálogo; al agregar un producto la línea toma la bodega con más existencias (si el producto ya está en la venta, la siguiente bodega libre), 1 unidad y sin descuento. Cada línea muestra subtotal y, si aplica, «Requiere autorización: descuento mayor a C$100 por unidad» o «… descuento en mayoreo (3 o más unidades)». El resumen muestra subtotal, descuento, total, IVA 15 % estimado y total a pagar. «Registrar venta» abre un diálogo «Venta confirmada» o «Venta enviada a autorización» con «Ver venta» y «Registrar otra venta».
- `/ventas` (`sales-page.tsx`): paginado del servidor, filtros por cliente, vendedor (solo con `sales:read-all`), estado y fechas (la API las lee en hora de Nicaragua, D-16), badges de estado, tarjetas en móvil y tabla desde `md`.
- `/ventas/:id` (`sales-detail-page.tsx`): cliente, vendedor, envío, quién autorizó, líneas con su motivo de autorización y totales con IVA estimado. En `IN_PROGRESS` muestra el motivo de rechazo y, si la venta es mía o tengo `sales:read-all` (la misma regla que `seesSale` en la API, BR-SAL-08), «Corregir y reenviar»: reabre el formulario precargado y manda `PUT`; un toast dice «Venta confirmada» o «Venta enviada a autorización».
- `App.tsx`: 3 imports y 3 rutas (`ventas`, `ventas/nueva`, `ventas/:id`). React Router ordena las rutas estáticas antes que `:id`, así que la `ventas/autorizaciones` de T-012 no choca.

**Fuera de `touches`**: nada. Solo este archivo (notas de cierre).

**Decisiones menores**
- Para un ADMIN (S-04) el aviso de la línea dice «Lo autorizas al registrar» y no aparece el aviso de «quedará pendiente».
- En el detalle, una venta ya confirmada muestra «Autorizado: …» en las líneas que lo requerían.
- Al corregir, las líneas de un producto que ya no está a la venta (`/api/stock/:id` → 404) se quitan y se avisa cuáles.
- El diálogo «Nuevo cliente» se renderiza fuera del `<form>` de la venta: React propaga el `submit` del formulario del diálogo a través del portal y registraría la venta.
- El dinero usa `modules/products/utils/format-money.ts` (no existe `src/utils/format-money.ts`).

**Verificación**
- Tests nuevos del cliente: +22 (`sale-rules.test.ts` 13, `sale-payload.test.ts` 9). Nombran BR-SAL-02, BR-SAL-03, BR-SAL-04, BR-SAL-05, BR-SAL-09 y D-15. Mutación comprobada: `>` → `>=` en el límite de C$100 hace fallar 2 tests.
- En vivo contra un Postgres local desechable (`prisma dev -n t013-sales`, ya detenido y borrado; sin `.env` en el worktree), con `migrate deploy` y datos propios por SQL (no se corrió `prisma:seed`). API compilada + Vite, a 375 px y con el usuario `vendedor`:
  - venta normal (1 refrigeradora de Bodega 2) → «Venta confirmada»; existencias de Bodega 2 de 5 a 4 en el buscador sin recargar;
  - «Nuevo cliente» en el diálogo → queda seleccionado y «Venta con envío» precarga su dirección;
  - descuento de 150 → aviso en la línea y «Venta enviada a autorización»;
  - el rechazo se simuló con SQL en la base local (el endpoint es de T-012, que corre en paralelo): la venta aparece «Por corregir» con el motivo; «Corregir y reenviar» trae la línea, el cliente y la dirección; con descuento de 100 → «Venta confirmada»;
  - D-15: refrigeradora 2 en Bodega 2 sin descuento + 1 en Bodega 1 con C$5 → aviso de mayoreo en la segunda línea; 9 unidades en Bodega 1 → «Solo hay 2 en esta bodega»;
  - `document.documentElement.scrollWidth` = 375 en `/ventas/nueva` (con dos líneas y errores) y en `/ventas`;
  - ADMIN a 1280 px: tabla con columna y filtro de vendedor.
- `pnpm run verify` en verde: API 246 tests y cliente 92.

**Pendientes**
- Con T-012 en `main`, repetir el paso de rechazo con el endpoint real en vez del SQL.
- T-020: nada nuevo en la API.

**PREGUNTA** (implementé la opción A; se cambia en el cliente sin tocar la API): ¿cómo se pide la dirección de envío?
- A (implementada, recomendada): casilla «Venta con envío», apagada por defecto. Al marcarla aparece la dirección precargada con la del cliente (BR-SAL-09: «si la venta es con envío, por defecto es la dirección del cliente»). Sin envío, `shippingAddress` queda `null`.
- B: el campo siempre visible y precargado; se manda salvo que el vendedor lo borre. Toda venta a un cliente con dirección quedaría «con envío» si nadie lo borra.
