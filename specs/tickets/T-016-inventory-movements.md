---
id: T-016
title: Adaptar la bitácora de movimientos de inventario (kardex) a entradas y ventas
status: done
phase: 3
depends_on: [T-010, T-011]
parallel_safe: true
touches:
  - apps/api/src/modules/inventory-movements/
  - apps/client/src/modules/inventory-movements/
  - apps/client/src/pages/inventory-movements-page.tsx
  - apps/client/src/App.tsx (ruta /inventario/movimientos)
requirements: [RF-5, RF-7, S-07, BR-INV-02]
---

## Objetivo

El módulo de movimientos ya existe (CU13). Hay que alinearlo con el nuevo modelo: solo `ENTRY`/`EXIT`, con bodega, y con enlaces a la entrada o la venta que lo originó.

## Contexto (leer antes)

- `specs/spec/01-domain-model.md` (`InventoryMovement`)
- `specs/spec/00-overview.md` (S-07)
- Módulo y tests actuales: `inventory-movements.service.spec.ts`

## Alcance

**Incluye**
- Quitar `ADJUSTMENT`, `reason` y cualquier referencia a órdenes de compra.
- Filtros: producto, bodega, tipo, fechas (día completo incluido, el fix existente), usuario. Solo `ADMIN` e `INVENTORY`.
- Cada fila: fecha, producto, bodega, tipo, cantidad, anterior → nuevo, usuario y referencia con enlace (entrada → `/inventario/entradas/:id`, venta → `/ventas/:id`).
- Mantener la exportación a Excel y PDF existente, con las columnas nuevas.
- Actualizar los tests existentes.

## Criterios de aceptación

- [ ] Tras una entrada y una venta de prueba, el kardex muestra ambos movimientos con la bodega y la referencia correctas.
- [ ] Tests actualizados y en verde.
- [ ] `pnpm run verify` en verde.

## Notas de cierre

**Hecho**
- API (`modules/inventory-movements`):
  - La ruta pasa de `/api/inventory/movements` a `/api/inventory-movements` (convención de `04-conventions.md`, como hizo T-010). La vieja da 404.
  - `GET /api/inventory-movements` (`inventory-movements:read`, solo ADMIN e INVENTORY). Filtros: `productId`, `warehouseId` (nuevo), `movementType` (`ENTRY | EXIT`; `ADJUSTMENT` da 400), `startDate`/`endDate` y `createdBy`. `supplierId` ya no existe (400 por `forbidNonWhitelisted`).
  - Fechas con `businessDayRange()` (D-16) para las dos puntas: el día va de 00:00 a 23:59:59.999 hora de Nicaragua. Se arregla el bug de `setHours`. Las fechas se validan con `@IsDateString` y mensaje en español.
  - Cada fila trae `warehouseId`, `warehouseName`, `previousQuantity`, `newQuantity`, `referenceType` (`INVENTORY_ENTRY | SALE`) y `referenceId`. Ya no trae `reason` ni `supplierName`.
  - Paginación: 10 por defecto, 100 como máximo (antes 20 por defecto). Se mantiene el registro en `UserAuditLog` (`INVENTORY_MOVEMENTS_LIST`), ahora también con `warehouseId`.
  - Nuevo `GET /api/inventory-movements/users` (`inventory-movements:read`): `[{ id, fullName }]` de los usuarios con al menos un movimiento, por nombre. Alimenta el filtro de usuario sin abrir `users:read` a INVENTORY, y solo expone nombres que ya salen en el kardex.
  - Se borró `GET /:id` (detalle). Su único uso era el diálogo de detalle, que sobra porque cada fila ya muestra todo.
- Cliente `/inventario/movimientos`:
  - Filtros: producto, bodega (nuevo, con `useWarehouses`), tipo (Entrada/Salida), usuario, «Desde», «Hasta» y «Limpiar filtros». Se quitó el filtro de proveedor (`supplier-combobox.tsx` borrado).
  - `UserCombobox` usa el endpoint nuevo y filtra localmente con cmdk. Ya no llama a `GET /users`, así que INVENTORY no recibe 403.
  - Filas: fecha, producto, bodega, tipo, cantidad, anterior → nuevo, usuario y referencia. Tarjetas en móvil y tabla desde `md`. Sin diálogo de detalle.
  - La referencia enlaza a `/inventario/entradas/:id` (con `inventory-entries:read`) o a `/ventas/:id` (con `sales:read-own`). Sin el permiso se muestra como texto: INVENTORY ve «Venta #xxxxxxxx» sin enlace, porque esa ruta le daría «sin permiso».
  - Excel y PDF con las columnas nuevas: Fecha, Producto, Bodega, Tipo, Cantidad, Anterior, Nuevo, Usuario y Referencia (tipo + id completo).
- `ProductCombobox` se queda donde estaba, así que los imports de T-010 y T-017 no cambian.

**Archivos principales**: `apps/api/src/modules/inventory-movements/{inventory-movements.service.ts,inventory-movements.controller.ts,dto/list-inventory-movements.dto.ts,entities/inventory-movement.entity.ts,interfaces/inventory-movement-filters.interface.ts}`, tests `inventory-movements.service.spec.ts` (reescrito) e `inventory-movements.controller.spec.ts` (nuevo). En el cliente: `apps/client/src/modules/inventory-movements/{components/movements-table.tsx,components/user-combobox.tsx,components/index.ts,hooks/use-inventory-movements.ts,types/api.ts,utils/export-movements.ts,utils/movement-labels.ts}`, sus 3 specs y `apps/client/src/pages/inventory-movements-page.tsx`.

**Fuera de `touches`, mínimo**
- `App.tsx`: se agregó la ruta `inventario/entradas/:id` → `InventoryEntriesPage` (solo líneas nuevas). Antes no existía: el detalle de una entrada era solo un diálogo, y el enlace del kardex caía en `*` → inicio.
- `pages/inventory-entries-page.tsx` (4 líneas): con `:id` en la URL abre el `EntryDetailDialog` de esa entrada; al cerrarlo vuelve a `/inventario/entradas`.

**Verificación**
- Tests: API 18 en el módulo (antes 8) y cliente 15.
  - API: «BR-INV-02» (una entrada y una venta salen con bodega, anterior → nuevo y referencia); D-16 (el último día entra completo: 23:30 hora local del día final queda dentro; una sola punta deja la otra abierta); filtros de producto, bodega, tipo y usuario (el `count` usa el mismo `where`); paginación 10/100; orden; productos activos por defecto; auditoría; usuarios del filtro.
  - API, controller: guard real (ADMIN e INVENTORY pasan en los 2 endpoints; SELLER y BILLING → 403) y DTO (`ADJUSTMENT`, `supplierId` y fecha inválida → 400).
  - Cliente: filas de entrada y venta con bodega, tipo, anterior → nuevo y usuario; `href` de cada referencia; referencia como texto sin permiso; orden; exportación con las columnas y valores nuevos; la URL de exportación usa la ruta nueva y pasa `warehouseId`.
- Smoke HTTP contra un Postgres local desechable (`prisma dev -n t016-kardex`, ya borrado; sin `.env` en el worktree): `migrate deploy` y un script propio de datos, sin `prisma:seed`. Pasaron las 24 comprobaciones:
  - INVENTORY registra 2 entradas (Bodega 1: 5 u.; Bodega 2: 4 u.) y el vendedor una venta de 1 u. desde Bodega 2, que queda `CONFIRMED`.
  - El kardex muestra el `ENTRY` en Bodega 1 (0 → 5, referencia a la entrada) y el `EXIT` en Bodega 2 (4 → 3, referencia a la venta, usuario el vendedor), con la venta primero.
  - Filtros de bodega, tipo, usuario y producto, y su combinación. `startDate=endDate=hoy` (hora de Nicaragua) incluye todo; `startDate=mañana` no trae nada.
  - `/inventory-movements/users` para INVENTORY devuelve solo los 2 usuarios con movimientos; ADMIN, que no hizo ninguno, no sale. INVENTORY sigue con 403 en `/users`. SELLER → 403 en los 2 endpoints. Ruta vieja → 404 y filtros inválidos → 400.
- En el navegador:
  - INVENTORY en móvil (la ventana no bajó de 500 px; sin scroll horizontal): tarjetas con bodega y anterior → nuevo. El combo de usuario carga sin 403 y al elegir al vendedor queda 1 movimiento. «Entrada #…» abre `/inventario/entradas/:id` con el detalle de esa entrada, y al cerrarlo vuelve al listado. La venta sale como texto. Sin errores en consola.
  - ADMIN a 1280 px: tabla con las 8 columnas y enlaces a la entrada y a la venta.
- `pnpm run verify` en verde: API 256 tests, cliente 66.

**Pendientes**
- `/ventas/:id` todavía no existe en este worktree: la crea T-013, en paralelo. Hasta integrarla, el enlace a una venta (solo para ADMIN y quien tenga `sales:read-own`) cae en `*` → inicio.
- Se mantiene el comportamiento anterior de ocultar los movimientos de productos desactivados (`includeInactiveProducts` sin control en la UI). Para un kardex de auditoría puede convenir mostrarlos; no lo pide el ticket.
- Las referencias muestran los últimos 8 caracteres del id porque ni entradas ni ventas tienen número propio.
- T-020: documentar la ruta nueva `/api/inventory-movements`, el endpoint `/users` y que ya no existe `GET /:id`.
- Sin migraciones ni comandos de base pendientes.
