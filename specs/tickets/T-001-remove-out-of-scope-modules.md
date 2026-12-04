---
id: T-001
title: Eliminar módulos fuera del diseño (categorías, órdenes de compra, pedidos/despacho)
status: todo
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

_(Las llena el trabajador: qué hizo, qué dejó pendiente y por qué.)_
