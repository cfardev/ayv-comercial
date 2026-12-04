---
id: T-017
title: Alertas de bajo inventario y umbral de stock
status: done
phase: 3
depends_on: [T-009]
parallel_safe: true
touches:
  - apps/api/src/modules/alerts/ (nuevo)
  - apps/api/src/modules/products/ (solo el endpoint PATCH /:id/threshold)
  - apps/api/src/app.module.ts
  - apps/client/src/modules/alerts/ (nuevo)
  - apps/client/src/pages/alerts-page.tsx (nuevo)
  - apps/client/src/layouts/dashboard-layout.tsx (campana en el encabezado)
  - apps/client/src/pages/dashboard-home-page.tsx (widget)
  - apps/client/src/App.tsx (ruta /alertas)
requirements: [RF-10, D-08, BR-ALR-01, BR-ALR-02]
---

## Objetivo

Escenarios «Definir umbral de stock» y «Consultar alertas» (monografía, tabla C4).

## Contexto (leer antes)

- Monografía, tabla C4, figura 24
- `specs/spec/03-business-rules.md` (BR-ALR-01, BR-ALR-02)

## Alcance

**Incluye**
- `PATCH /api/products/:id/threshold` `{ lowStockThreshold }` (entero 0–100 000; solo `products:threshold`).
- `GET /api/alerts/low-stock` (`alerts:read`): pares producto–bodega en alerta (BR-ALR-01), con producto, bodega, cantidad y umbral, ordenados por la cantidad. `GET /api/alerts/low-stock/count` para la campana.
- UI `/alertas`: lista (tarjetas en móvil) con un badge «Sin existencias» o «Stock bajo»; para ADMIN, acción «Definir umbral» por producto (diálogo). Campana en el encabezado con el contador para ADMIN e INVENTORY (se refresca al navegar y cada 60 s); widget en el inicio.
- Mover la edición del umbral fuera del formulario de producto, si estaba ahí.

## Criterios de aceptación

- [ ] Test BR-ALR-01: umbral 0 nunca alerta; quantity == umbral alerta; producto inactivo no alerta.
- [ ] `INVENTORY` ve las alertas pero recibe 403 al cambiar el umbral.
- [ ] Al vender hasta bajar del umbral, la alerta aparece sin hacer nada más.
- [ ] `pnpm run verify` en verde.

## Notas de cierre

**Hecho**
- API, `PATCH /api/products/:id/threshold` (`products:threshold`, solo ADMIN): `{ lowStockThreshold }` entero de 0 a 100 000 (`UpdateThresholdDto`, mensajes en español; un string o `null` da 400). Producto inexistente → 404. Devuelve el producto con el filtro de costo de T-008.
- API, módulo nuevo `alerts` (`alerts:read`, ADMIN e INVENTORY): `GET /api/alerts/low-stock` devuelve los pares producto–bodega en alerta, `{ productId, barcode, productName, brandName, warehouseId, warehouseName, quantity, lowStockThreshold, status }`, sin costo, ordenados por cantidad (de menor a mayor; empates por producto y bodega). `GET /api/alerts/low-stock/count` → `{ count }`. Nada se guarda: se calcula en cada consulta (D-08).
- BR-ALR-01 reutiliza T-009: la consulta trae solo productos activos con umbral > 0, y cada bodega pasa por `stockStatus()` de `inventory-stock` (OUT o LOW = alerta). Una bodega sin fila `Stock` cuenta como 0, igual que en Existencias. Las bodegas salen de `InventoryStockService.listWarehouses()`.
- Cliente `/alertas`: tarjetas en móvil y tabla desde `md`, con el badge de Existencias («Bodega 1: 0 · Sin existencias» / «3 · Stock bajo») y el umbral. Si no hay alertas: «No hay productos con stock bajo.» ADMIN ve «Definir umbral» en cada alerta y otro en el encabezado de la página (ver PREGUNTA). El diálogo usa react-hook-form + Zod; el campo vacío es error (no se guarda como 0) y al guardar 0 avisa que el producto deja de alertar.
- Campana en el encabezado (ADMIN e INVENTORY): contador en rojo (99+ como máximo), enlace a `/alertas`. Se refresca en cada navegación (invalida `["alerts"]`) y cada 60 s. Widget en Inicio con el total y las 5 alertas más urgentes, y «Ver alertas».
- «Mover la edición del umbral fuera del formulario»: no había nada que mover; T-008 ya la dejó en solo lectura en el formulario de edición, y así queda.

**Archivos principales**: `apps/api/src/modules/alerts/{alerts.module.ts,alerts.controller.ts,alerts.service.ts,entities/low-stock-alert.entity.ts,alerts.service.spec.ts,alerts.controller.spec.ts}`, `apps/api/src/modules/products/{products.controller.ts,products.service.ts,dto/update-threshold.dto.ts}` (+ tests en sus specs), `apps/api/src/app.module.ts`; `apps/client/src/modules/alerts/{components/low-stock-list.tsx,components/low-stock-bell.tsx,components/low-stock-widget.tsx,components/threshold-dialog.tsx,hooks/use-alerts.ts,types/api.ts,types/schema.ts}` (+ `low-stock-list.test.tsx`, `schema.test.ts`), `apps/client/src/pages/alerts-page.tsx`; en los archivos de registro solo se agregaron líneas: `App.tsx` (ruta `alertas`), `dashboard-layout.tsx` (campana), `dashboard-home-page.tsx` (widget).

**Fuera de `touches`, mínimo**
- `apps/api/src/modules/inventory-stock/inventory-stock.service.ts`: `export` en `stockStatus` (una palabra), para reutilizar la regla de T-009 en vez de copiarla.
- `apps/client/src/modules/inventory-stock/components/stock-list.tsx`: `export` en `StockBadge` (una palabra), para que alertas y Existencias muestren el mismo badge.
- Se importa sin cambios `ProductCombobox` de `modules/inventory-movements` (buscador del diálogo) y `useProduct` de `modules/products`. Si T-016 mueve o borra el combobox, hay que ajustar el import en `threshold-dialog.tsx`.

**Decisiones menores**
- `GET /alerts/low-stock` no se pagina: el ticket no lo pide, el widget necesita las primeras y el total, y el máximo es 2 × productos con umbral. El cálculo y el conteo se hacen en memoria sobre los productos con umbral (comentario `shortcut:` en el service: pasar a un `COUNT` en SQL si el catálogo supera ~10 000 productos).
- El badge reutiliza `StockBadge`, que muestra la cantidad junto a la etiqueta («0 · Sin existencias»).
- Guardar un umbral invalida alertas, Existencias (su estado «Stock bajo» depende del umbral) y productos.
- Cambiar el umbral no escribe en `UserAuditLog` (no se pide).
- La lista de `/alertas` también se refresca cada 60 s, para no quedar atrás de la campana.

**Verificación**
- Tests nuevos: API +14. BR-ALR-01: cantidad = umbral alerta y umbral + 1 no; umbral 0 y producto inactivo nunca alertan (la consulta solo lee `status: true, lowStockThreshold > 0`); 0 unidades alertan como OUT también sin fila `Stock`; orden por cantidad; la alerta aparece en cuanto el stock baja al umbral, sin nada guardado (D-08). Permisos con el guard real: ADMIN e INVENTORY leen alertas, SELLER y BILLING → 403; INVENTORY → 403 en `/threshold` (BR-ALR-02), ADMIN pasa. DTO: acepta 0 y 100 000; rechaza -1, 100 001, 2.5, `"5"` y `null`. Service: guarda el umbral y 404 si no existe. Cliente +10: esquema Zod (vacío, negativo, decimal, > 100 000, texto, sin producto) y la lista (badges, «Umbral: 3», sin «Definir umbral» si no se pasa la acción, y la acción entrega la alerta). Con la mutación `<=` → `<` en `stockStatus()`, fallan el test «cantidad = umbral» y el de D-08.
- Smoke contra un Postgres local desechable (`prisma dev -n t017-alerts`, ya borrado; sin `.env` en el worktree, `DATABASE_URL` por variable y scripts con guarda de `localhost`): `migrate deploy` y un script propio con 6 productos (umbral = cantidad, 0 unidades, umbral 0, inactivo, sin filas `Stock`). No se corrió `prisma:seed`. Por HTTP: INVENTORY ve 4 alertas en el orden esperado y sin `cost`; el de umbral 0 y el inactivo no aparecen; SELLER → 403; INVENTORY → 403 en `/threshold`; 100 001 → 400 «El umbral no puede superar 100 000.»; producto inexistente → 404. Una «venta» (decremento de `Stock` de 4 a 3 con umbral 3) hace subir el contador de 4 a 5 sin hacer nada más; umbral 0 lo baja de nuevo.
- En el navegador (Vite + API local): ADMIN a 375 px ve la campana con el contador, el widget en Inicio y las tarjetas; con «Definir umbral» del encabezado buscó un producto con umbral 0, el campo se llenó con su umbral actual, guardó 5 y la alerta, el toast y el contador aparecieron al instante; desde una tarjeta puso 0 y la alerta desapareció. A 1280 px, la tabla con la columna Acciones. INVENTORY ve la lista y la campana, sin columna Acciones ni botones. Cambiando datos por la API, la campana pasó de 6 a 4 al navegar dentro de la app (sin recargar la página).
- `pnpm run verify` en verde: API 138 tests y cliente 57 tests.

**Pendientes**
- T-011/T-013: después de confirmar una venta (y T-010 después de una entrada), invalidar `alertsQueryKeyRoot` (`["alerts"]`, en `modules/alerts/hooks/use-alerts.ts`) para que la campana cambie sin esperar a navegar o a los 60 s.
- T-020: documentar `GET /api/alerts/low-stock`, `GET /api/alerts/low-stock/count` y `PATCH /api/products/:id/threshold`.
- El encabezado todavía no muestra nombre y rol (pendiente de T-003).
- Sin migraciones ni comandos de base pendientes.

**PREGUNTA** (implementé la opción A; se cambia sin tocar la API): ¿dónde define ADMIN el umbral de un producto que todavía no alerta? Con umbral 0 un producto nunca aparece en `/alertas`, así que el «Definir umbral» de cada alerta solo sirve para productos que ya tienen umbral.
- A (implementada, recomendada): en `/alertas`, además del botón por alerta, un «Definir umbral» en el encabezado abre el mismo diálogo con un buscador de productos activos. Todo queda en la pantalla de Alertas, como en `05-ui.md`.
- B: una acción «Definir umbral» en la tabla de Productos para ADMIN (toca `modules/products` del cliente, fuera de `touches`).
- C: A y B a la vez.
