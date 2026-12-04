---
id: T-008
title: Gestión de productos (código de barras, garantía, costo confidencial, precio)
status: done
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

**Hecho**
- API, confidencialidad (RNF-5): el filtrado de `cost` pasa del controller al service. Cada método que devuelve un producto recibe el rol (`req.user.roleSlug`) y usa `canViewCost`/`stripCost` de T-003. Aplica a listado, detalle, crear, editar, desactivar y reactivar, así que INVENTORY tampoco recibe el costo después de crear (S-06). En `ProductEntity`, `cost` ahora es opcional.
- API, existencias: `stockCurrent` se reemplaza por `stocks: [{ warehouseId, warehouseName, quantity }]` (una entrada por bodega, ordenadas por nombre, 0 si no hay fila `Stock`) y `stockTotal`. El dinero sale con 2 decimales (`"450.50"`).
- API, crear: `cost` y `price` obligatorios y ≥ 0. Se acepta `price < cost` (el aviso lo da el formulario). `warrantyMonths` va de 0 a 120. Se quitó `lowStockThreshold` de crear y editar (lo edita T-017). BR-INV-06: el producto nuevo crea `Stock` en 0 para cada bodega en la misma transacción. Código duplicado → 409 «Ya existe un producto con ese código de barras».
- API, editar: el DTO ya no acepta `cost` ni `price` (con `forbidNonWhitelisted` responde 400 «property cost should not exist»).
- API, `PATCH /products/:id/pricing` (solo `products:pricing`): `cost` y `salePrice` son opcionales (precio y/o costo); el que se omite conserva su valor. Si nada cambia → 400. Escribe `PriceHistory` en la misma transacción. El cálculo usa `Decimal`.
- API, listado: busca por nombre, código de barras o nombre de marca (ya no por características). Si se omite `status`, lista solo activos (convención de 04). Se valida `status ∈ {true,false,ALL}`. Límite por defecto 10.
- API, `deactivation-info`: devuelve `{ productName, stockTotal, pendingSalesCount }` y pide `products:deactivate` (antes `products:read`). Desactivar no se bloquea, solo se avisa. `deactivate` devuelve el producto.
- Cliente: tabla con columnas Producto (nombre + código de barras), Marca, «Bodega 1», «Bodega 2», Total, Precio, «Costo» (solo con `products:view-cost`), Estado y acciones. La acción «Cambiar precio» solo aparece con `products:pricing`. Por debajo de `md` se ocultan imagen, marca, bodegas, costo y estado; el desglose por bodega queda bajo el total (`0 / 0`). Formulario con código de barras, características, garantía y marca. Costo y precio se piden solo al crear; al editar se muestran en solo lectura (el costo solo si viene en la respuesta) junto con el umbral. El aviso de desactivación menciona existencias y ventas pendientes. Las páginas de productos usan `can()`.
- Marcas: sin cambios. Los permisos del API (`brands:*` para ADMIN e INVENTORY y `GET /brands/picker` con `products:read`) ya coinciden con la matriz, y el formulario de productos usa el picker.

**Archivos principales**: `apps/api/src/modules/products/{products.service.ts,products.controller.ts,dto/*,entities/product.entity.ts}`, tests nuevos `products.service.spec.ts` y `products.controller.spec.ts`; `apps/client/src/modules/products/{components/*,hooks/use-products.ts,types/*,utils/*}`, `apps/client/src/pages/{productos-page,producto-create-page,producto-edit-page}.tsx`.

**Fuera de `touches`, mínimo**: `apps/client/src/modules/inventory-movements/components/product-combobox.tsx`, donde `code` pasa a `barcode` (3 líneas). Usa el tipo `Product` del módulo de productos y sin el cambio no compila.

**Decisiones menores**
- Borrado `modules/products/components/supplier-combobox.tsx`: el producto ya no tiene proveedor y nadie más lo importaba.
- `utils/format-money.ts` nuevo: los precios de productos se muestran en córdobas (`C$13,200.00`, `es-NI`/`NIO`). Antes salían en pesos argentinos. `stock-table.tsx` (T-009) sigue con ARS; puede importar este helper.
- En `/pricing`, «margen negativo» ahora es `precio < costo` (antes `≤`). Se mantiene la confirmación en dos pasos que ya existía (`forceNegativeMargin` y `forceLargeVariation` > 50 %). El ticket solo dice «advertencia» para crear.
- «Ventas pendientes» = `IN_PROGRESS` + `PENDING_AUTHORIZATION`. Las `CONFIRMED` ya descontaron inventario.
- Se conserva la creación de marca nueva desde el formulario de producto (`brandMode: "new"`): los dos roles con `products:create` también tienen `brands:create`.
- Se quitó el badge de stock bajo de la tabla: las alertas son de T-017 y van por bodega.
- `useProductDeactivationInfo` con `gcTime: 0`, para no avisar con existencias de una consulta vieja. Si esa consulta falla, aparece un toast (antes el botón no hacía nada).

**Verificación**
- Tests nuevos: API +17 (cost para INVENTORY/SELLER/ADMIN en listado y detalle, INVENTORY sin costo al crear, BR-INV-06 duplicado → 409 y existencias en 0, precio < costo aceptado, `PriceHistory` al cambiar precio, sin cambios → 400, `deactivation-info`, guard real: INVENTORY → 403 en `/pricing`). Cliente +4 (esquema y payloads). Con mutaciones (quitar `stripCost` o cambiar la clave de `/pricing` a `products:update`) fallan los tests correspondientes.
- Smoke HTTP contra un Postgres local desechable (`prisma dev`, ya borrado; el symlink `.env` se quitó durante la prueba para no poder tocar Railway): migrate deploy + seed, login con los usuarios del seed, y se confirmaron todos los criterios por HTTP: 409, sin `cost` para INVENTORY/SELLER, 403 en `/pricing`, `PriceHistory`, 400 al editar `cost` y búsqueda por marca.
- En el navegador: ADMIN ve Costo y «Cambiar precio». INVENTORY no ve ninguno de los dos, la edición no muestra el costo y el alta avisa cuando precio < costo. A 375 px, filas compactas.
- `pnpm run verify` en verde: API 38 tests, cliente 32 tests.

**Pendientes**
- Los productos del seed no tienen imágenes y el formulario exige al menos una, así que para editar un producto del seed primero hay que subir una imagen. No se cambió la regla.
- Dos altas simultáneas con el mismo código de barras: la segunda choca con el índice único y da 500, no 409 (solo hay verificación previa).
- Los filtros `minPrice`/`maxPrice` siguen en el API, aunque la UI no los usa.
- Sin migraciones ni comandos de base pendientes.
