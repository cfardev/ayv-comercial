---
id: T-007
title: Gestión de proveedores
status: done
phase: 1
depends_on: [T-003]
parallel_safe: true
touches:
  - apps/api/src/modules/suppliers/
  - apps/client/src/modules/suppliers/
  - apps/client/src/pages/proveedor*.tsx
  - apps/client/src/pages/proveedores-page.tsx
requirements: [RF-12]
---

## Objetivo

Caso de uso «Gestionar proveedor» (monografía, tabla C5) para `ADMIN` e `INVENTORY`. El módulo ya existe: hay que alinearlo con el nuevo schema.

## Contexto (leer antes)

- Monografía, Anexo C, tabla C5
- `specs/spec/01-domain-model.md` (`Supplier`: `taxId` pasa a `ruc`; se elimina `commercialConditions`; ya no hay relación con productos)

## Alcance

**Incluye**
- Campos: `name` (nombre o razón social, único), `ruc` (único, 14 caracteres normalizados), `phone`, `address`, `contactName`, `email` (con formato válido si viene).
- Endpoints existentes adaptados: listar (búsqueda por nombre, RUC o contacto; Activos por defecto), detalle, crear, editar, desactivar, reactivar; más un selector liviano de activos para la pantalla de entradas.
- Quitar todo lo relacionado con productos por proveedor y órdenes de compra.
- UI adaptada a los campos.

## Criterios de aceptación

- [ ] Duplicado de nombre o RUC → 409 con un mensaje claro.
- [ ] `SELLER` y `BILLING` reciben 403.
- [ ] Tests del service: crear, duplicado, desactivar.
- [ ] `pnpm run verify` en verde.

## Notas de cierre

**Hecho**
- T-002 ya había dejado la API con `ruc` y sin `commercialConditions`. Aquí se completó:
  - RUC normalizado en el DTO (`@Transform`): se quitan espacios y guiones y se pasa a mayúsculas. Después se valida `^[A-Z0-9]{14}$` con el mensaje «El RUC debe tener 14 caracteres alfanuméricos.». La regla es la misma que T-006 usa para clientes.
  - Mensajes de validación en español en los DTO de crear y editar. En la edición, `name` y `ruc` se pueden omitir, pero ya no se pueden borrar con `null`. Antes `name: null` pasaba la validación y el service respondía 500.
  - Nuevo `GET /api/suppliers/picker?search=&limit=` (`suppliers:read`). Devuelve solo los activos, como `{ id, name, ruc }`, ordenados por nombre, 50 por defecto y 100 como máximo. Busca por nombre o por RUC normalizado. Copia el patrón de `GET /api/brands/picker`. En el cliente se usa con `useSuppliersPicker(search)`, que queda listo para T-010.
  - En el listado, `limit` vale 10 por defecto (04-conventions). La búsqueda por RUC normaliza el término, así que «j031-000» encuentra «J031000…».
  - Duplicados: ya existían las comprobaciones de nombre (sin distinguir mayúsculas) y de RUC → 409 «Ya existe un proveedor con el nombre/RUC "…"». Ahora tienen tests.
- Cliente: los tipos, el esquema Zod, el formulario y la tabla pasan de `taxId` a `ruc`, y se quitaron las «Condiciones comerciales». El formulario manda `null` en los campos opcionales vacíos. Antes mandaba `""`, así que crear un proveedor sin correo daba 400. En móvil, la tabla esconde las columnas RUC, Contacto y Teléfono y muestra esos datos bajo el nombre. Los botones de acción quedan solo con icono y llevan `aria-label`.
- En el módulo de proveedores no quedaba nada de productos ni de órdenes de compra.

**Archivos principales**: `apps/api/src/modules/suppliers/{suppliers.controller.ts,suppliers.service.ts,dto/create-supplier.dto.ts,dto/update-supplier.dto.ts,dto/list-suppliers-picker.dto.ts,entities/supplier-summary.entity.ts}`, los tests `suppliers.service.spec.ts` y `suppliers.controller.spec.ts`, `apps/client/src/modules/suppliers/{types/api.ts,types/schema.ts,hooks/use-suppliers.ts,components/supplier-form.tsx,components/suppliers-table.tsx}` y `apps/client/src/pages/proveedores-page.tsx`.

**Fuera de `touches`**: nada.

**Tests** (21 nuevos)
- Service: crear (con los campos vacíos guardados como `null` y el registro en la auditoría), nombre duplicado → 409, RUC duplicado → 409, editar con el RUC de otro proveedor → 409, desactivar (con su auditoría), desactivar uno ya inactivo → 400, id inexistente → 404, el listado muestra solo activos y usa `limit` 10, el picker devuelve solo activos.
- Controlador: el `PermissionsGuard` real, con la matriz de roles real, se recorre sobre los 7 endpoints. `SELLER` y `BILLING` reciben 403 en todos; `ADMIN` e `INVENTORY` pasan. Se comprobó que el test falla si se quita el `@RequirePermissions` del picker. Además, el `ValidationPipe` con la configuración de `main.ts` normaliza el RUC, rechaza un RUC inválido con el mensaje en español, rechaza un correo mal formado, rechaza `commercialConditions` y no deja vaciar `name` ni `ruc` en la edición.
- El ticket no implementa reglas BR-…, así que ningún test nombra una.

**Verificación**: `pnpm run verify` en verde (API 42 tests, cliente 28). No se probó contra una base real ni en el navegador: el `.env` apunta a producción.

**Pendientes**
- Los otros módulos que leen proveedores (`products/supplier-combobox`, `product-form`, `inventory-movements/supplier-combobox`, `stock-page`) siguen usando `useSuppliers` paginado. Compilan sin cambios. Quitar el proveedor de productos, existencias y kardex toca a T-008, T-009 y T-016.
- La pantalla de edición sigue tomando el proveedor de `location.state`. Si se entra por URL directa, vuelve al listado. Usar `GET /api/suppliers/:id` ahí sería una mejora aparte.
- Igual que en el resto de los módulos, la escritura y su `userAuditLog` no van en una `$transaction`. Si se aplica RNF-6 al pie de la letra, convendría un ticket transversal.
- Si dos altas con el mismo nombre o RUC llegan a la vez, la restricción única de la base responde 500 (P2002) en vez de 409. Es poco probable.
