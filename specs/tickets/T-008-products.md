---
id: T-008
title: Gestión de productos (código de barras, garantía, costo confidencial, precio)
status: todo
phase: 1
depends_on: [T-003]
parallel_safe: true
touches:
  - apps/api/src/modules/products/
  - apps/api/src/modules/brands/
  - apps/client/src/modules/products/
  - apps/client/src/modules/brands/
  - apps/client/src/pages/producto*.tsx
  - apps/client/src/pages/productos-page.tsx
  - apps/client/src/pages/marcas-page.tsx
requirements: [RF-4, RNF-4, RNF-5, S-02, S-06]
---

## Objetivo

Caso de uso «Gestionar producto» (monografía, tabla 8): registrar, buscar, modificar y desactivar productos, con el costo visible solo para `ADMIN`.

## Contexto (leer antes)

- Monografía, tabla 8; política de precios (7.4)
- `specs/spec/01-domain-model.md` (`Product`), `02-roles-permissions.md` (confidencialidad), `03-business-rules.md` (BR-INV-06)
- Helper de visibilidad de costos de T-003

## Alcance

**Incluye**
- Campos: `barcode` (único), `name`, `brandId` (marca activa), `features`, `cost`, `price`, `warrantyMonths` (0–120), `lowStockThreshold` (solo lectura aquí: lo edita T-017), imágenes (UploadThing, ya existe).
- Crear (`ADMIN`, `INVENTORY`): `cost` y `price` obligatorios (≥ 0; `price ≥ cost` como advertencia, no como error).
- Editar (`ADMIN`, `INVENTORY`): todo menos `cost` y `price`.
- `PATCH /api/products/:id/pricing` (solo `ADMIN`, `products:pricing`): cambia precio y/o costo y escribe `PriceHistory` (ya existe; adaptarlo).
- Desactivar y reactivar con confirmación. La info previa a desactivar (endpoint existente `deactivation-info`) se adapta: avisa si el producto tiene existencias o ventas pendientes.
- Listar y buscar (todos los roles con `products:read`): búsqueda por nombre, marca o código de barras; filtros de marca y estado; cada fila trae **existencias por bodega** y el total, y el precio. Para usuarios sin `products:view-cost`, la respuesta **no incluye** `cost`.
- Marcas: el módulo sigue igual; solo se revisan sus permisos (`ADMIN`, `INVENTORY`) y que el selector de marcas lo pueda usar el formulario de productos.
- UI: tabla con columnas «Bodega 1», «Bodega 2», «Precio» y «Costo» (esta solo para ADMIN); formulario; acción «Cambiar precio» solo para ADMIN.

**Fuera de alcance**
- Pantalla de existencias para vendedores (T-009). Umbral y alertas (T-017).

## Criterios de aceptación

- [ ] Código de barras duplicado → 409 "Ya existe un producto con ese código de barras".
- [ ] Test: la respuesta de listado y detalle para `INVENTORY` y `SELLER` no contiene `cost`; para `ADMIN` sí.
- [ ] `INVENTORY` no puede llamar a `/pricing` (403).
- [ ] Cambiar el precio crea un registro en `PriceHistory`.
- [ ] `pnpm run verify` en verde.

## Notas de cierre

_(Las llena el trabajador.)_
