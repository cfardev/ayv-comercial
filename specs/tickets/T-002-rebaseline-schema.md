---
id: T-002
title: Rehacer el schema Prisma según la monografía, con una migración inicial nueva y seed base
status: todo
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

_(Las llena el trabajador. Incluir los comandos exactos del paso 6 para el orquestador.)_
