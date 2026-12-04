---
id: T-009
title: Consulta de existencias por bodega
status: done
phase: 1
depends_on: [T-008]
parallel_safe: true
touches:
  - apps/api/src/modules/inventory-stock/
  - apps/client/src/modules/inventory-stock/
  - apps/client/src/pages/stock-page.tsx
  - apps/client/src/App.tsx (ruta /inventario/existencias)
requirements: [RF-6, RNF-3, RNF-5]
---

## Objetivo

Proceso 7.6.1 resuelto: el vendedor consulta al instante la disponibilidad, la bodega, la cantidad y el precio vigente de un producto, sin llamar a nadie.

## Contexto (leer antes)

- Monografía 7.6.1, escenario «Buscar producto» (tabla 8), figura 24 (estados de existencias)
- `specs/spec/01-domain-model.md` (`Warehouse`, `Stock`)
- `specs/spec/03-business-rules.md` (BR-ALR-01, para el estado "stock bajo")

## Alcance

**Incluye**
- `GET /api/stock` (`stock:read`): paginado; búsqueda por nombre, marca o código de barras; filtros de bodega y de estado (`available | low | out`). Cada fila: producto (código, nombre, marca, precio, garantía), cantidad por bodega, total y estado derivado por bodega (`OUT` si 0; `LOW` si `0 < qty ≤ threshold` con `threshold > 0`; si no, `AVAILABLE`). Solo productos activos. **Sin costo.**
- `GET /api/stock/:productId`: el mismo detalle de un producto.
- `GET /api/warehouses`: lista de las 2 bodegas (para selectores).
- UI `/inventario/existencias`: buscador con foco automático, resultados como tarjetas grandes en móvil (nombre, precio, badge por bodega con la cantidad y un color por estado) y tabla en escritorio. Mensaje «Sin resultados».
- Rendimiento (RNF-3): la búsqueda responde en < 2 s con 1 000 productos (índices en `name` y `barcode`; agregar `pg_trgm` si hace falta va en su propia migración, y el ticket deja de ser `parallel_safe`).

## Criterios de aceptación

- [ ] Un producto sin entradas aparece con 0 en ambas bodegas y estado «Sin existencias».
- [ ] Tests del service: cálculo del estado por bodega (out, low, available, threshold 0).
- [ ] `BILLING` recibe 403; `SELLER` sí puede consultar.
- [ ] `pnpm run verify` en verde.

## Notas de cierre

**Hecho**
- API: la ruta pasa de `GET /api/inventory/stock` a `GET /api/stock` y `GET /api/stock/:productId` (`05-ui.md` da por eliminada `inventory/stock`). Las dos piden `stock:read`. Cada fila trae `{ id, barcode, name, brandName, price, warrantyMonths, stocks: [{ warehouseId, warehouseName, quantity, status }], stockTotal }`. `price` sale con 2 decimales. **Nunca trae `cost`**: no se lee de la base, así que no hace falta `stripCost`. Solo productos activos. El detalle de un producto inactivo o inexistente da 404.
- Estado por bodega (`OUT | LOW | AVAILABLE`) según el ticket y BR-ALR-01: `OUT` si la cantidad es 0, `LOW` si `0 < qty ≤ threshold` (con threshold 0 nunca hay `LOW`) y si no, `AVAILABLE`. Si falta la fila `Stock`, cuenta como 0 en esa bodega.
- Filtros: `search` (nombre, marca o código de barras, `ILIKE`), `stockStatus=available|low|out` y `warehouseId`, más `page` y `limit` (por defecto 10, máximo 100). Orden por nombre. Un `stockStatus` inválido da 400 con mensaje en español.
- `GET /api/warehouses` (`stock:read`): `[{ id, name, location }]` ordenadas por nombre. Es un `WarehousesController` dentro de `inventory-stock`, para no salir de `touches`.
- Cliente `/inventario/existencias`: buscador con foco automático (`h-11` en móvil), selector de estado y selector de bodega. En móvil, tarjetas grandes: nombre, marca, código, precio en C$, un badge por bodega («Bodega 1: 5 · Disponible», verde, ámbar o rojo), garantía y total. Desde `md`, una tabla con una columna por bodega. Si no hay resultados, «Sin resultados». Los precios usan `modules/products/utils/format-money.ts` (antes salían en ARS).

**Archivos principales**: `apps/api/src/modules/inventory-stock/{inventory-stock.service.ts,inventory-stock.controller.ts,warehouses.controller.ts,inventory-stock.module.ts,dto/list-stock.dto.ts,entities/stock.entity.ts,interfaces/stock-filters.interface.ts}`, tests nuevos `inventory-stock.service.spec.ts` y `inventory-stock.controller.spec.ts`; `apps/client/src/modules/inventory-stock/{components/stock-list.tsx,components/stock-list.test.tsx,hooks/use-stock.ts,types/api.ts}`, `apps/client/src/pages/stock-page.tsx`.

**Fuera de `touches`**: nada. `App.tsx` no cambió: la ruta `/inventario/existencias` ya la creó T-003.

**Decisiones menores**
- Filtro de estado = productos con **al menos una** bodega en ese estado. `warehouseId` solo acota ese filtro a una bodega, así que solo no filtra filas. Por eso en la UI el selector de bodega («En cualquier bodega / En Bodega 1 / En Bodega 2») está deshabilitado mientras el estado es «Todos los estados». Las filas siempre traen las dos bodegas. Ver PREGUNTA abajo.
- En la consulta, `stockStatus` va en minúsculas y `status` sale en mayúsculas, tal como lo escribe el ticket.
- El filtro por estado corre en SQL (un `CASE` con la misma regla que `stockStatus()` en TypeScript), porque Prisma no compara `stocks.quantity` contra `products.low_stock_threshold`. Esa parte usa `$queryRaw` con `Prisma.sql` (parámetros, sin `Unsafe`). El resto de la fila sale de `findMany` tipado.
- Se quitaron el ordenamiento por columnas, los filtros de marca y `isActive`, el filtrado de costo en el controller, `useStockDetail` (sin uso) y `stock-table.tsx` (lo reemplaza `stock-list.tsx`). El ticket no pide nada de eso.
- `GET /warehouses` pide `stock:read`, que tienen ADMIN, SELLER e INVENTORY: los tres roles que usan selector de bodega (existencias, entradas T-010, ventas T-013).

**Verificación**
- Tests nuevos: API +15. Estado por bodega: `OUT` con 0 aunque haya umbral; `LOW` en los bordes 1 y = umbral (BR-ALR-01); `AVAILABLE`; umbral 0 nunca da `LOW` (BR-ALR-01). Producto sin filas `Stock` → 0 y `OUT` en las dos bodegas. Respuesta sin `cost` y con precio a 2 decimales. 404 para un producto inactivo o inexistente. Paginación en el orden de la base. Guard real: BILLING → 403 y SELLER → permitido en los 3 endpoints. Cliente +2: «Sin resultados», y un producto sin entradas muestra «Bodega 1: 0 · Sin existencias» y «Bodega 2: 0 · Sin existencias». Con la mutación `<=` → `<` en el borde de `LOW`, el test BR-ALR-01 falla.
- Smoke contra un Postgres local desechable (`prisma dev -n t009-stock`, ya borrado; sin `.env` en el worktree): `migrate deploy` más un script propio con 1 000 productos (20 inactivos, 100 sin filas `Stock`, umbrales 0 y 3). No se corrió `prisma:seed`. Por HTTP: BILLING → 403 en `/stock`, `/stock/:id` y `/warehouses`; SELLER → 200; `/api/inventory/stock` → 404; `stockStatus=bogus` → 400; producto sin entradas → 0/`OUT` en las dos bodegas; inactivo → 404; búsqueda por código y por marca correcta. Las claves de la fila no incluyen `cost`.
- Filtro SQL contra estado en TypeScript: un script recorrió todas las páginas de las 9 combinaciones de estado × (sin bodega, Bodega 1, Bodega 2). Comparó los totales y las filas con un cálculo independiente sobre los datos generados y revisó el `status` de las 980 filas activas. Todo coincide.
- RNF-3 (medido con `curl`, en local, API compilada sobre PGlite, `limit=100`): de 65 a 120 ms por request con 1 000 productos, incluido el guard JWT. El `ILIKE '%…%'` recorre la tabla entera, pero con 1 000 filas no pesa. No hizo falta `pg_trgm` ni migración, así que el ticket sigue siendo `parallel_safe`.
- En el navegador (SELLER): a 375 px, foco en el buscador, tarjetas con badges y C$; «Sin resultados» con una búsqueda vacía. A 1280 px, la tabla; «Stock bajo» + «En Bodega 2» solo muestra filas con Bodega 2 en stock bajo.
- `pnpm run verify` en verde: API 120 tests y cliente 47 tests.

**Pendientes**
- T-010 y T-011/T-013: después de registrar una entrada o confirmar una venta, invalidar `stockQueryKeyRoot` (`["inventory-stock"]`) para que Existencias se refresque sin esperar el sondeo de 60 s.
- T-013 puede reutilizar `GET /api/stock?search=` para el buscador de productos de la venta (SELLER tiene `stock:read`; trae precio y existencias por bodega).
- Sin migraciones ni comandos de base pendientes.

**PREGUNTA** (implementé la opción A; se puede cambiar sin tocar el schema): ¿qué hace el filtro de bodega?
- A (implementada, recomendada): acota el filtro de estado. «Sin existencias» + «Bodega 2» = productos en 0 en Bodega 2. Sin estado elegido, el selector de bodega está deshabilitado. Las tarjetas siempre muestran las dos bodegas.
- B: la bodega sola también filtra, y deja los productos con existencias (> 0) en esa bodega. Así «¿qué hay en Bodega 2?» se responde con un solo selector.
- C: como A, pero la respuesta y las tarjetas muestran solo la bodega elegida.
