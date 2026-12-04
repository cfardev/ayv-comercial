---
id: T-002
title: Rehacer el schema Prisma según la monografía, con una migración inicial nueva y seed base
status: done
phase: 0
depends_on: [T-001]
parallel_safe: false
touches:
  - apps/api/prisma/schema.prisma
  - apps/api/prisma/migrations/
  - apps/api/prisma/seed.ts
  - apps/api/src/ (solo para que compile)
requirements: [D-02, RF-4, RF-5, RF-7, RF-9, RNF-6]
---

## Objetivo

Dejar el modelo de datos exactamente como `specs/spec/01-domain-model.md`, con **una sola migración inicial** (D-02: la base se puede reiniciar), un seed base y la API compilando.

## Contexto (leer antes)

- `specs/spec/01-domain-model.md` (schema objetivo, normativo)
- `specs/spec/00-overview.md` (D-02, S-03, S-08)
- `CLAUDE.md` (deploy: pre-deploy corre `prisma:migrate`; nunca `prisma:seed` en deploy)

## Alcance

**Incluye**
- Reescribir `schema.prisma` con los modelos y enums de la spec (`@map` / `@@map` en todo).
- Borrar `prisma/migrations/*` y generar una migración `init` nueva (`prisma migrate dev --create-only --name init`, revisar el SQL).
- Agregar a la migración (o al seed) las filas fijas: `DocumentSequence('INVOICE', 0)` y las **dos bodegas** (`Bodega 1`, `Bodega 2`). Recomendado: insertarlas en el SQL de la migración, para que existan en producción sin correr el seed.
- Reescribir `seed.ts`: limpia las tablas y crea un usuario por rol (`admin`, `vendedor`, `inventario`, `facturador`; contraseña de desarrollo documentada en `README.md`), 3–5 marcas, 2 proveedores y ~10 productos con `Stock` en 0. **Sin ventas ni entradas**: esas se crean con la app.
- Corregir lo mínimo en `apps/api/src` para que compile contra el nuevo cliente Prisma (renombres de campos, relaciones eliminadas). Los endpoints pueden quedar con comportamiento provisional; su rediseño es de T-004…T-016. Deja `// TODO(T-0xx)` donde quede algo provisional.
- Actualizar `UserRole` en `apps/api/src/common/constants` y `apps/client/src/lib/user-roles.ts` a los 4 roles (labels: Administrador, Vendedor, Encargado de inventario, Facturador).

**Fuera de alcance**
- Matriz de permisos y menú (T-003).
- Lógica de negocio de cada módulo.

## Tareas

1. Reescribir el schema; `pnpm prisma:generate`.
2. Borrar las migraciones viejas y generar `init`; revisar el SQL (FKs, unique, índices en FKs y en `sales.status`, `sales.confirmed_at`, `invoices.issued_at`).
3. Insertar las filas fijas (bodegas, secuencia).
4. Seed nuevo.
5. Arreglar la compilación de la API (y del cliente, si algo depende de tipos compartidos).
6. **Reinicio de la base de Railway (destructivo).** El trabajador **no** lo ejecuta: deja listos los comandos en "Notas de cierre". El orquestador pide confirmación al usuario y luego corre `prisma migrate reset --force --skip-seed` (o equivalente) contra el `DATABASE_URL` del `.env`, seguido de `pnpm prisma:seed`.
7. `pnpm run verify`.

## Criterios de aceptación

- [ ] El schema coincide con `01-domain-model.md`; todo modelo tiene `@@map` y todo campo `@map`.
- [ ] Existe una única carpeta de migración y `prisma migrate diff` contra el schema no muestra diferencias.
- [ ] Una base vacía queda, solo con `migrate deploy`, con 2 bodegas y `DocumentSequence('INVOICE')` en 0.
- [ ] El seed crea los 4 usuarios de prueba y el catálogo base sin errores.
- [ ] `pnpm run verify` en verde.

## Verificación

```bash
pnpm prisma:generate
cd apps/api && pnpm exec prisma migrate diff --from-migrations prisma/migrations --to-schema-datamodel prisma/schema.prisma --shadow-database-url "$SHADOW_DATABASE_URL"   # o equivalente
pnpm run verify
```

## Notas de cierre

**Hecho**
- `schema.prisma` reescrito según `01-domain-model.md`: enums `UserRole` (4 roles), `UserStatus`, `CustomerType`, `MovementType` (sin `ADJUSTMENT`), `SaleStatus`; modelos nuevos `Warehouse`, `Stock`, `DocumentSequence`; borrados `Category`, `Inventory`, `Order`, `DispatchOrder`, `PurchaseOrder*`. Todo campo escalar con `@map` y todo modelo con `@@map`. Índices en todas las FK y en `sales.status`, `sales.confirmed_at`, `invoices.issued_at`.
- Una sola migración, `prisma/migrations/20261203000000_init/`, generada sin base con `prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script`. Al final inserta las filas fijas: bodegas `warehouse-1`/`Bodega 1` y `warehouse-2`/`Bodega 2`, y `document_sequences('INVOICE', 0)`.
- `seed.ts` nuevo: limpia las tablas (menos bodegas y secuencias), deja `INVOICE` en 0, hace upsert de las 2 bodegas y crea 4 usuarios (`admin`, `vendedor`, `inventario`, `facturador`, contraseña `Ayv12345`, documentada en `README.md`), 5 marcas, 2 proveedores y 10 productos con `Stock` 0 en ambas bodegas. Se puede correr dos veces seguidas.
- API compilando contra el cliente nuevo (cambios mínimos, con `TODO(T-0xx)`):
  - Roles: `USER_ROLE_LABELS` con 4 roles. En `ROLE_PERMISSIONS`, `INVENTORY` hereda la lista de `INVENTORY_MANAGER` y `BILLING` recibe la parte de la matriz que ya existe (clientes + `products:read`). `TODO(T-003)`.
  - Usuarios: `email` opcional en entidad y respuesta de login. Al crear un usuario desde la API, `username = email` (`TODO(T-005)`). El login sigue siendo por correo (`TODO(T-004)`), así que los usuarios del seed también tienen correo `<usuario>@ayv.test`.
  - Clientes: API con los nombres nuevos (`type`, `name`, `idCard`, `ruc`, `phone` obligatorio, sin `email`). Duplicado de cédula o RUC → 409. Sin reglas de formato (`TODO(T-006)`).
  - Proveedores: `taxId` → `ruc`; quitado `commercialConditions`.
  - Productos: `code` → `barcode`, `description` → `features`, `minimumStock` → `lowStockThreshold`; quitados proveedor, unidad y categoría; marca obligatoria; la entidad expone `warrantyMonths`. Duplicado → 409 "Ya existe un producto con ese código de barras". Existencias sumadas desde `Stock`.
  - Entradas: borrado el flujo de creación por orden de compra (`POST /inventory/entries` y sus DTO). Quedan listado y detalle de solo lectura, con proveedor, bodega y creador; **no** exponen `unitCost` (RNF-5). `TODO(T-010)`.
  - Kardex: sin `reason`, sin filtro por proveedor ni `ADJUSTMENT`; la respuesta mantiene `productCode` (ahora es el código de barras). Spec existente actualizado.
  - Existencias: SQL crudo sobre `stocks`, sin proveedor; la respuesta mantiene `code`/`minStock`. `TODO(T-009)`.
- Cliente: `user-roles.ts` con los 4 roles y sus labels, y el mapa de redirección de `login-form.tsx`.

**Archivos principales**: `apps/api/prisma/schema.prisma`, `apps/api/prisma/migrations/20261203000000_init/migration.sql`, `apps/api/prisma/seed.ts`, `apps/api/src/modules/{customers,suppliers,products,inventory-entries,inventory-movements,inventory-stock,users}/`, `apps/api/src/auth/permissions/role-permissions.map.ts`, `apps/api/src/common/constants/user-role-labels.ts`, `apps/client/src/lib/user-roles.ts`, `README.md`.

**Fuera de `touches`, mínimo**: `README.md` (contraseña de desarrollo, lo pide el alcance), `apps/client/src/modules/auth/components/login-form.tsx` (su mapa usaba los roles viejos) y `SUM(quantity)::int` en `inventory-stock`: el `SUM` devolvía `BigInt`, lo que ya rompía la serialización JSON de `GET /api/inventory/stock` y clasificaba 0 unidades como `LOW`. Era un problema previo; se arregló porque esa consulta se reescribió aquí.

**Verificación (sin tocar Railway)**: sobre un Postgres local desechable (`prisma dev`, servidor PGlite, ya borrado):
- `prisma migrate deploy` sobre una base vacía crea `Bodega 1`, `Bodega 2` e `INVOICE = 0`.
- `prisma migrate diff --from-migrations prisma/migrations --to-schema prisma/schema.prisma` → "No difference detected." (igual contra la base ya migrada).
- `seed.ts` corrió dos veces sin errores: 4 usuarios con sus roles, 5 marcas, 2 proveedores, 10 productos y 20 filas de `stocks` en 0.
- Smoke test de los servicios tocados contra esa base: listados de existencias (búsqueda, orden y filtro por estado), CRUD de productos con 409 por duplicado, crear, editar y duplicar clientes, búsqueda y edición de proveedores, listados de entradas y kardex, y alta de usuario `BILLING`.
- `pnpm run verify` en verde: API 9 tests, cliente 20 tests.

**Paso 6, para el orquestador (destructivo, pedir confirmación antes)**. En Prisma 7, `migrate reset` ya no corre el seed y no tiene `--skip-seed`. Orden recomendado: **reiniciar la base antes del push**. Si se hace push primero, el pre-deploy (`migrate deploy`) intentará aplicar `init` sobre las tablas viejas, fallará y Railway seguirá con el despliegue anterior.

```bash
# desde la raíz del repo, con el .env apuntando a Railway
cd apps/api && pnpm exec prisma migrate reset --force    # borra todo y aplica 20261203000000_init (prisma.config.ts lee ../../.env)
pnpm exec prisma migrate status                           # debe decir "Database schema is up to date"
cd ../.. && pnpm prisma:seed                              # tsx apps/api/prisma/seed.ts; borra y recrea los datos base
# después: commit + push a main; el pre-deploy `prisma:migrate` queda sin cambios que aplicar
```

**Pendientes y efectos temporales (hasta su ticket)**
- La UI de clientes, proveedores y productos todavía usa los campos viejos: crear y editar devuelven 400 y algunas columnas salen vacías (T-006, T-007, T-008). En existencias y kardex, el filtro por proveedor devuelve 400 si se usa (T-009, T-016).
- Sin endpoint para registrar entradas (T-010). Como el seed no crea entradas, todas las existencias quedan en 0.
- El script raíz `prisma:reset` (`migrate dev --name reset` + seed) es peligroso con el `.env` de producción. No se tocó.
- Riesgo: después del paso 6, producción tiene usuarios con la contraseña de desarrollo `Ayv12345`. Conviene cambiar al menos la de `admin` cuando exista el restablecimiento de contraseñas (T-005).
- Sin tests nuevos: el ticket no implementa reglas BR-…. Los criterios se verificaron contra la base local de arriba.
