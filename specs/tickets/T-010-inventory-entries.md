---
id: T-010
title: Entradas de mercancía por compra e historial de costos
status: done
phase: 1
depends_on: [T-007, T-008, T-009]
parallel_safe: true
touches:
  - apps/api/src/modules/inventory-entries/
  - apps/client/src/modules/inventory-entries/
  - apps/client/src/pages/inventory-entr*.tsx
  - apps/client/src/App.tsx (rutas /inventario/entradas*)
requirements: [RF-5, RNF-6, BR-INV-01..05]
---

## Objetivo

Caso de uso «Gestionar entrada de mercancía» (monografía, tabla C3): registrar compras que suman existencias en una bodega y guardan el costo de cada compra.

## Contexto (leer antes)

- Monografía, tabla C3, proceso 7.6.4, política de inventario (7.4)
- `specs/spec/03-business-rules.md` (BR-INV-01 a BR-INV-05)
- `specs/spec/02-roles-permissions.md` (cost-history solo ADMIN)

## Alcance

**Incluye**
- `POST /api/inventory-entries` (`inventory-entries:create`): `{ supplierId, warehouseId, entryDate?, notes?, items: [{ productId, quantity, unitCost }] }`. En **una transacción**: crea la entrada y sus líneas, hace upsert de `Stock` sumando la cantidad, escribe un `InventoryMovement` `ENTRY` por línea (previous/new) y actualiza `Product.cost` (BR-INV-04).
- No se permiten productos repetidos en la misma entrada (se suman o se rechaza; elige uno y documéntalo).
- `GET /api/inventory-entries` (paginado; filtros de proveedor, bodega, fechas y producto) y `GET /:id`. Para quien no tiene `inventory-entries:cost-history`, las respuestas **no traen** `unitCost` ni totales de costo.
- `GET /api/inventory-entries/cost-history/:productId` (dentro de este módulo, para no tocar `products`, que T-017 modifica en paralelo), solo ADMIN: fecha, proveedor, bodega, cantidad y costo unitario de cada compra; «Producto sin entradas registradas» si no hay.
- UI: listado de entradas; formulario «Nueva entrada» (proveedor, bodega, fecha, líneas con buscador de producto, cantidad y costo; total calculado visible solo para ADMIN, porque INVENTORY escribe el costo pero no ve el total acumulado); detalle; botón «Historial de costos» por producto en el módulo de entradas (solo ADMIN). Si se quiere el acceso desde la pantalla de productos, se agrega después en un ticket aparte, sin solaparse con T-017.
- Borrar todo resto de la relación con órdenes de compra.

## Criterios de aceptación

- [ ] Test: una entrada de 2 líneas sube el stock de esa bodega, crea 2 movimientos `ENTRY` con previous/new correctos y actualiza `Product.cost`.
- [ ] Test: si una línea es inválida (producto inactivo, cantidad 0), no se guarda nada (rollback).
- [ ] Test: la respuesta para `INVENTORY` no contiene `unitCost`.
- [ ] No existe ningún endpoint que modifique `Stock` fuera de entradas y ventas.
- [ ] `pnpm run verify` en verde.

## Notas de cierre

**Hecho**
- API: la ruta pasa de `GET /api/inventory/entries` a `/api/inventory-entries`, como pide el ticket. La ruta vieja da 404.
- `POST /api/inventory-entries` (`inventory-entries:create`) hace todo en una sola `$transaction`:
  - valida BR-INV-05 (proveedor activo, bodega existente, productos activos);
  - crea la entrada con sus líneas;
  - hace upsert de `Stock` con `increment` (crea la fila si falta);
  - escribe un `InventoryMovement` `ENTRY` por línea, con `previousQuantity = nueva − cantidad`, `referenceType = "INVENTORY_ENTRY"` y `referenceId` = la entrada;
  - pone `Product.cost` = `unitCost` (BR-INV-04).
  El incremento es atómico, así que `previous/new` sale del mismo `UPDATE … RETURNING`.
- DTO: `quantity` entero ≥ 1, `unitCost` ≥ 0 con hasta 2 decimales, al menos una línea, `entryDate` ISO opcional (si falta, `now()`) y `notes` de hasta 500 caracteres. Mensajes en español.
- **Productos repetidos en la misma entrada: se rechazan** (400 «Un producto aparece en más de una línea…»). No se suman porque las dos líneas pueden traer costos distintos y no habría un `unitCost` claro. El formulario marca la línea repetida antes de enviar.
- `GET /api/inventory-entries`: paginado (10 por defecto, 100 como máximo). Filtros `supplierId`, `warehouseId`, `productId` (entradas con al menos una línea de ese producto), `fromDate` y `toDate`. Orden por fecha de entrada y luego por creación, de la más nueva a la más vieja. Cada fila trae `itemCount` y `totalQuantity`. `GET /:id` trae las líneas.
- Confidencialidad (RNF-5, S-06): `unitCost` por línea y `totalCost` por entrada solo con `inventory-entries:cost-history`. Va en el service con `canViewCost(role, INVENTORY_ENTRIES_COST_HISTORY)` y aplica a listado, detalle y respuesta del POST. INVENTORY escribe el costo, pero no lo recibe de vuelta.
- `GET /api/inventory-entries/cost-history/:productId` (solo `inventory-entries:cost-history`): `[{ entryId, entryDate, supplierName, warehouseName, quantity, unitCost }]`, de la compra más nueva a la más vieja. Devuelve `[]` si el producto no tiene entradas y 404 si no existe.
- Cliente `/inventario/entradas`:
  - Filtros: proveedor (picker nuevo con `useSuppliersPicker`, solo activos), bodega, producto, «Desde» y «Hasta», y «Limpiar filtros».
  - Listado: tarjetas en móvil y tabla desde `md`. La columna «Total» solo aparece con cost-history. El detalle se abre en un diálogo.
  - ADMIN ve en el detalle el costo de cada línea, el total y un botón «Historial de costos» por producto. También hay un botón «Historial de costos» general con un buscador de producto. Si el producto no tiene compras, se muestra «Producto sin entradas registradas».
- Cliente `/inventario/entradas/nueva`:
  - Campos: proveedor, bodega, fecha (hoy por defecto) y líneas con buscador de producto, cantidad y costo unitario. Se pueden agregar y quitar líneas, y siempre queda al menos una. También hay observaciones.
  - Subtotal por línea y «Total de la entrada» solo para quien tiene cost-history (ADMIN). El total se calcula en centavos para que sea exacto.
  - Al registrar: toast «Entrada registrada» y vuelta al listado. Se invalidan las consultas de entradas, existencias (`["inventory-stock"]`, pendiente de T-009), productos y movimientos.
- No quedan restos de órdenes de compra: sin coincidencias de `purchase order`, `referenceNumber`, `entryNumber`, `lotNumber` ni `expirationDate` en `apps/*/src`.

**Archivos principales**: `apps/api/src/modules/inventory-entries/{inventory-entries.service.ts,inventory-entries.controller.ts,dto/create-inventory-entry.dto.ts,dto/list-inventory-entries.dto.ts,entities/inventory-entry.entity.ts,interfaces/inventory-entry-filters.interface.ts}`, tests nuevos `inventory-entries.service.spec.ts` y `inventory-entries.controller.spec.ts`. En el cliente: `apps/client/src/modules/inventory-entries/{components/entry-form.tsx,components/entry-detail-dialog.tsx,components/cost-history-dialog.tsx,components/supplier-picker.tsx,hooks/use-inventory-entries.ts,types/api.ts,types/schema.ts,utils/entry-payload.ts,utils/entry-payload.test.ts,utils/format-entry-date.ts}`, `apps/client/src/pages/{inventory-entries-page.tsx,inventory-entry-create-page.tsx}` y la ruta `inventario/entradas/nueva` en `App.tsx`.

**Fuera de `touches`**: nada modificado. Se importan sin cambios `ProductCombobox` (de `inventory-movements`, solo productos activos), `useWarehouses` y `stockQueryKeyRoot` (de `inventory-stock`), `useSuppliersPicker` y `formatMoney`.

**Decisiones menores**
- Fecha de entrada: el formulario manda el día elegido a las 12:00 hora local, en ISO. Así el día no cambia al pasar a UTC. El filtro de fechas compara días UTC (`setUTCHours(23,59,59,999)` para `toDate`). El smoke encontró que el patrón de movimientos (`setHours`, hora local del servidor) dejaba fuera las entradas del mismo día en un servidor con UTC−6. Por eso aquí se usa UTC.
- El costo se quita con un spread condicional en el presentador, no con `stripCost`, porque `stripCost` no conoce `totalCost`. Así no hubo que tocar `common/utils/cost-visibility.ts`.
- Registrar una entrada no escribe `PriceHistory`: según BR-INV-04, el historial de costos queda en `InventoryEntryItem`. `PriceHistory` sigue siendo del cambio manual de precio (T-008).
- El historial de costos también acepta productos inactivos (sirve para consulta) y no está paginado.
- Se quitó el filtro de texto `search` (nombre de proveedor) en favor de los filtros que pide el ticket.
- La ruta `/inventario/entradas/nueva` hereda `inventory-entries:read` en `ProtectedRoute`. La página además exige `inventory-entries:create`. Con la matriz actual da lo mismo: solo ADMIN e INVENTORY tienen esos permisos.

**Verificación**
- Tests nuevos: API +24 y cliente +5.
  - API, reglas: BR-INV-01/02/04 (2 líneas: upsert con `increment`, 2 movimientos `ENTRY` con previous/new 5→8 y 0→2, `Product.cost` actualizado); BR-INV-05 (producto inactivo: no se escribe nada; también proveedor inactivo, bodega o producto inexistente y cantidad 0, costo negativo y entrada sin líneas en el DTO); RNF-6 (un fallo en la línea 2 sale de `$transaction` y nada se escribe fuera de ella).
  - API, respuestas: INVENTORY sin `unitCost` ni `totalCost` en POST, detalle y listado; ADMIN con `unitCost` y total `"951.50"`; filtros; historial de costos (filas, `[]` y 404).
  - API, permisos: guard real (ADMIN todo, INVENTORY sin historial, SELLER/BILLING 403).
  - API, BR-INV-01: un test recorre `apps/api/src` y falla si un archivo fuera de `modules/inventory-entries/` o `modules/sales/` escribe en `Stock` (llamadas `.stock.update/upsert/create/delete…` o SQL `UPDATE/INSERT/DELETE stocks`). Así se cumple el criterio «ningún endpoint modifica `Stock` fuera de entradas y ventas». Hoy no hay ninguno.
  - Cliente: total exacto en centavos, líneas incompletas, BR-INV-05 en el esquema, producto repetido y payload con la fecha a mediodía local.
  - Mutaciones: si el costo se muestra siempre, falla el test de INVENTORY. Si se usa `previousQuantity = nueva`, falla el test de BR-INV-02.
- Smoke HTTP contra un Postgres local desechable (`prisma dev -n t010-entries`, ya borrado; sin `.env` en el worktree). Se corrió `migrate deploy` y un script propio de datos, sin `prisma:seed`. Pasaron las 33 comprobaciones:
  - el stock sube y se crea la fila que faltaba;
  - movimiento previous 5 → new 8;
  - `Product.cost` actualizado;
  - INVENTORY sin costos y ADMIN con `totalCost` `"521.50"`;
  - rollback real con un producto inactivo (stock, costo, entradas y movimientos sin cambios);
  - 400 para cantidad 0, proveedor inactivo y producto repetido;
  - historial con 2 compras, `[]` y 404;
  - INVENTORY → 403 en el historial y SELLER → 403;
  - filtros y la ruta vieja → 404.
- En el navegador: INVENTORY a 375 px ve los errores del formulario en español, registra una entrada (toast) y el detalle no muestra costos ni total. ADMIN a 1280 px ve la columna Total, el detalle con costos y el historial desde la línea, y el total del formulario es exacto (3 × 0,10 = C$0.30).
- `pnpm run verify` en verde: API 144 tests, cliente 52.

**Pendientes**
- Concurrencia no verificada contra un Postgres real. Con 10 POST en paralelo sobre PGlite (`prisma dev`): 8 confirmados, stock 8 → 16 y movimientos encadenados sin huecos ni repetidos. Los otros 2 dieron 500 («portal does not exist») y 2 dieron 404 al releer después del commit. Supongo que es una limitación de PGlite, que tiene un solo backend y no soporta transacciones interactivas en paralelo. En Postgres el `UPDATE … increment` bloquea la fila. Conviene repetirlo en un entorno con Postgres real.
- Si dos primeras entradas de un par producto–bodega sin fila `Stock` llegan a la vez, la segunda puede chocar con el índice único (P2002 → 500). Es poco probable, porque T-008 crea `Stock` en 0 para cada bodega.
- T-016: el filtro `endDate` de movimientos usa `setHours` (hora local del servidor). En un servidor que no esté en UTC deja fuera el último día. Aquí se usa `setUTCHours`.
- Las entradas creadas por API sin `entryDate` guardan la hora real y quedan antes que las del mismo día hechas desde la UI (que guardan las 12:00). La UI siempre manda la fecha.
- El acceso al historial de costos desde la pantalla de productos queda para otro ticket, como dice el alcance.
- Sin migraciones ni comandos de base pendientes.
