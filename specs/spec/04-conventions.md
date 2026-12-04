# 04 — Convenciones de implementación

Complementa `AGENTS.md` y `CLAUDE.md` (que mandan). Antes de escribir código nuevo, **copia el patrón de un módulo existente** en lugar de inventar uno.

## API (`apps/api`)

- **Estructura por módulo**: `src/modules/<module>/` con `<module>.module.ts`, `.controller.ts`, `.service.ts`, `dto/`, `entities/`, `interfaces/`. Referencia: `modules/brands`, `modules/customers`.
- **Rutas** bajo `/api/<module>` en inglés y kebab-case (`/api/inventory-entries`, `/api/sales/:id/authorize`).
- **Auth**: `JwtAuthGuard` global; `@RequirePermissions(PERMISSION_KEYS.X)` + `PermissionsGuard` en cada endpoint; `@Public()` solo en login.
- **Validación**: DTOs con `class-validator` y `class-transformer`; `ValidationPipe` global. Mensajes de validación para el usuario en español.
- **Paginación** (RNF-3): query `page`, `limit` (por defecto 10, máximo 100) y respuesta `PaginatedResult<T>` = `{ data, total, page, limit, totalPages }`.
- **Filtro de activos**: `status` = `"true" | "false" | "ALL"`; si se omite, solo activos.
- **Transacciones** (RNF-6): toda operación que toca más de una tabla usa `prisma.$transaction(async (tx) => …)`. Entradas, confirmación de ventas y facturas son interactivas, con bloqueo o actualización condicional.
- **Dinero**: `Decimal` de Prisma; nunca `number` de JS para sumar montos en el servidor. En JSON se serializa como string con 2 decimales.
- **Errores**: `NotFoundException`, `ConflictException` (duplicados, transición inválida, sin existencias), `BadRequestException` / `UnprocessableEntityException` (regla de negocio), todos con mensaje en español.
- **Confidencialidad**: quitar los campos de costo de la respuesta según el permiso (ver `02-roles-permissions.md`). Hacerlo en el service o serializer, no en el controller.
- **Auditoría**: las acciones administrativas sobre usuarios siguen usando `UserAuditLog`.

## Base de datos

- Cambios de schema: `pnpm prisma:migrate:dev --create-only --name <nombre>`, revisar el SQL y aplicar. **El `.env` local apunta a la base de Railway (producción).** Después de T-002 nunca corras `prisma:seed`, `prisma:reset` ni `migrate reset` sin que el orquestador lo autorice.
- Solo T-002 reescribe el schema completo. Si otro ticket necesita tocar `schema.prisma`, **no se puede correr en paralelo** (ver `specs/README.md`).

## Cliente (`apps/client`)

- **Estructura por módulo**: `src/modules/<module>/{components,hooks,types,utils}`; páginas en `src/pages/`; rutas en `src/App.tsx`. Referencia: `modules/customers`.
- **Datos**: TanStack Query + `authFetch` (`src/lib/auth-fetch.ts`); esquemas Zod en `types/schema.ts`; formularios con react-hook-form + `@hookform/resolvers/zod`.
- **UI**: componentes shadcn de `src/components/ui`, iconos Tabler, Tailwind 4. Textos visibles en español.
- **Móvil primero** (RNF-2): cada pantalla debe usarse cómodamente a 375 px de ancho. En tablas, una vista de tarjetas o columnas colapsables en móvil.
- **Permisos**: ocultar acciones y menús sin permiso con el helper de `auth-context`; nunca mostrar costos a quien no tiene `products:view-cost`.
- **Listados**: paginados del lado del servidor (`data-table-pagination.tsx`), selector de estado con **Activos** por defecto.

## Tests y verificación

- **API**: Vitest; tests unitarios de service con Prisma mockeado (patrón en `modules/inventory-movements/inventory-movements.service.spec.ts`). Toda regla `BR-…` nueva que implementa un ticket lleva al menos un test que la nombra en el `it(...)`.
- **Cliente**: Vitest + happy-dom para lógica no trivial (cálculo de totales, esquemas Zod).
- **Definición de terminado** de cualquier ticket: `pnpm run verify` en verde (typecheck + lint + build + test), criterios de aceptación cumplidos y la sección "Notas de cierre" del ticket llena.
