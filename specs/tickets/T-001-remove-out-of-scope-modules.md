---
id: T-001
title: Eliminar módulos fuera del diseño (categorías, órdenes de compra, pedidos/despacho)
status: done
phase: 0
depends_on: []
parallel_safe: false
touches:
  - apps/api/src/modules/categories/
  - apps/api/src/modules/purchase-orders/
  - apps/api/src/app.module.ts
  - apps/api/src/auth/permissions/
  - apps/client/src/modules/categories/
  - apps/client/src/modules/purchase-orders/
  - apps/client/src/pages/
  - apps/client/src/App.tsx
  - apps/client/src/layouts/dashboard-layout.tsx
  - apps/client/src/lib/permission-keys.ts
requirements: [D-01, D-03]
---

## Objetivo

Quitar del código todo lo que la monografía no contempla, para que el resto de tickets trabajen sobre una base limpia. **No se toca `schema.prisma`**: los modelos se eliminan en T-002.

## Contexto (leer antes)

- `specs/spec/00-overview.md` (D-01, D-03)
- `specs/spec/05-ui.md` (rutas que se eliminan)

## Alcance

**Incluye**
- API: borrar `modules/categories` y `modules/purchase-orders`, sacarlos de `app.module.ts` y quitar sus `PERMISSION_KEYS` (`CATEGORIES_*`, `PURCHASE_ORDERS_*`) y sus entradas en `ROLE_PERMISSIONS`.
- Las referencias a categoría y orden de compra en otros módulos (`products`, `inventory-entries`) que impidan compilar se reducen al mínimo para que compile: quitar el filtro o el include. El rediseño real lo hacen T-008 y T-010.
- Cliente: borrar `modules/categories`, `modules/purchase-orders`, las páginas `categorias-page.tsx`, `purchase-order-*.tsx` y `dev-todo-page.tsx`, sus rutas en `App.tsx` y las entradas del menú; quitar también las rutas `pedidos`, `despachos`, `dev/todo` y `inventory/stock` (duplicada) y los `Placeholder` que queden sin uso.
- Quitar los campos de categoría de los formularios y tablas de productos del cliente.

**Fuera de alcance**
- Cambios de schema y migraciones (T-002).
- Rediseñar productos o entradas (T-008, T-010).

## Tareas

1. `grep -rn "categor\|purchase-order\|purchaseOrder\|PurchaseOrder" apps/*/src` para encontrar todas las referencias.
2. Borrar los módulos y las páginas; limpiar imports, rutas y menú.
3. Ajustar `products` e `inventory-entries` lo justo para compilar (en entries puede quedar un `TODO(T-010)` si la entrada dependía de la orden de compra; esa pantalla puede quedar deshabilitada hasta T-010).
4. Correr `pnpm run verify`.

## Criterios de aceptación

- [ ] No queda ninguna referencia a categorías ni órdenes de compra en `apps/api/src` ni en `apps/client/src` (salvo el cliente Prisma generado, que se regenera en T-002).
- [ ] El menú no muestra Categorías, Órdenes de compra, Pedidos, Despachos ni TODO.
- [ ] `pnpm run verify` en verde.

## Verificación

```bash
grep -rniE "categor|purchase.?order" apps/api/src apps/client/src --include=*.ts --include=*.tsx
pnpm run verify
```

## Notas de cierre

**Hecho**
- API: borrados `modules/categories` y `modules/purchase-orders`; fuera de `app.module.ts`; quitadas las claves `CATEGORIES_*` y `PURCHASE_ORDERS_*` de `permission-keys.ts` y `ROLE_PERMISSIONS`.
- API `products`: quitado el filtro `categoryId`, el include `category`, `categoryId`/`categoryName` de la entidad, `categoryId` del DTO de update y la validación de categoría al reactivar.
- API `inventory-stock` (fuera de `touches`, mínimo): quitados el `JOIN categories` del SQL crudo, el filtro/orden por categoría y `categoryName`. Hacía falta porque es SQL crudo: cuando T-002 borre la tabla, el typecheck no lo detectaría y fallaría en ejecución.
- Cliente: borrados `modules/categories`, `modules/purchase-orders`, `categorias-page`, `purchase-order-create-page`, `purchase-orders-page`, `dev-todo-page`; rutas `pedidos`, `despachos`, `purchase-orders*`, `categorias`, `dev/todo`, `inventory/stock` (duplicada) y todos los `Placeholder` (`inventario`, `reportes`, `configuracion`, según `05-ui.md`: "cualquier Placeholder restante"), junto con sus entradas de menú y títulos.
- Cliente productos y existencias: quitados el campo de categoría del formulario, la columna de las tablas, los filtros y los tipos. La prop `active` de `ProductForm` solo servía para autoseleccionar la categoría, así que también se quitó.
- Entradas (cliente, fuera de `touches`, mínimo): borrados `create-entry-form.tsx` e `inventory-entry-create-page.tsx`, la ruta `inventario/entries/nuevo`, el botón "Nueva entrada" (`TODO(T-010)`), el hook `useCreateInventoryEntry` y `purchaseOrderId` de los tipos. El listado sigue funcionando.
- `login-form.tsx`: las redirecciones por rol apuntaban a rutas borradas (`/despachos`, `/reportes`, `/inventario`). Ahora van a `/`, `/` e `/inventario/stock`. T-003/T-004 rehacen esto.
- `dashboard-home-page.tsx` (maqueta estática): renombrado `stockCategorias` → `stockLevels` y sus textos. La maqueta todavía muestra tarjetas de "Pedidos" y "Despachos" con datos falsos; las reemplaza T-003.

**Referencias que quedan (`grep` del criterio 1), obligadas por el schema actual**
- `products`: `CreateProductDto.categoryId` + `assertCategoryActive` + `categoryId` en `create`, porque `Product.categoryId` sigue siendo obligatorio en `schema.prisma`. Marcadas con `TODO(T-002)`.
- `inventory-entries` (API): todo el flujo de creación por orden de compra y el include `purchaseOrder` (de donde salen `referenceNumber` y `supplierName` del listado), porque `InventoryEntry.purchaseOrderId` es obligatorio. Marcado con `TODO(T-010)`.
- En el cliente no queda ninguna referencia.

**Efectos temporales hasta T-002**
- Crear un producto desde la UI falla con 400 porque el formulario ya no envía `categoryId` y la API lo exige. Editar sí funciona.
- No se pueden registrar entradas desde la UI (pantalla deshabilitada hasta T-010).

**Sin tests nuevos**: el ticket no implementa reglas BR-…. `pnpm run verify` en verde (API: 9 tests; cliente: 20 tests).
