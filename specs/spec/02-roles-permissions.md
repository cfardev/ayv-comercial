# 02 — Roles y permisos

Actores de la monografía (9.1, tabla 6) → `UserRole`:

| Rol | Actor | Puestos |
|-----|-------|---------|
| `ADMIN` | ACT-01 Administrador | Propietarios (José Argüello, Roxana Varela) |
| `SELLER` | ACT-02 Vendedor | Vendedores |
| `INVENTORY` | ACT-03 Encargado de inventario | Tatiana Urbina |
| `BILLING` | ACT-04 Facturador | Marbely López |

Los permisos siguen siendo **estáticos por rol** en código (`apps/api/src/auth/permissions/`), con una copia espejo en `apps/client/src/lib/permission-keys.ts`. `ADMIN` recibe todos.

## Matriz

| Permiso | ADMIN | SELLER | INVENTORY | BILLING |
|---------|:-----:|:------:|:---------:|:-------:|
| `users:read/create/update/deactivate/reactivate/reset-password` | ✔ | | | |
| `customers:read/create/update/deactivate/reactivate` | ✔ | ✔ | | ✔ |
| `suppliers:read/create/update/deactivate/reactivate` | ✔ | | ✔ | |
| `brands:read/create/update/deactivate/reactivate` | ✔ | | ✔ | |
| `products:read` | ✔ | ✔ | ✔ | ✔ |
| `products:create/update/deactivate/reactivate/upload` | ✔ | | ✔ | |
| `products:pricing` (cambiar precio y costo) | ✔ | | | |
| `products:threshold` (definir umbral de stock) | ✔ | | | |
| `products:view-cost` | ✔ | | | |
| `stock:read` | ✔ | ✔ | ✔ | |
| `inventory-entries:read/create` | ✔ | | ✔ | |
| `inventory-entries:cost-history` | ✔ | | | |
| `inventory-movements:read` | ✔ | | ✔ | |
| `sales:create` | ✔ | ✔ | | |
| `sales:read-own` | ✔ | ✔ | | |
| `sales:read-all` | ✔ | | | |
| `sales:authorize` | ✔ | | | |
| `invoices:read/create` | ✔ | | | ✔ |
| `alerts:read` | ✔ | | ✔ | |
| `reports:read` | ✔ | | | |

## Confidencialidad (RNF-4, RNF-5)

- **Costos** (`Product.cost`, `InventoryEntryItem.unitCost`, historial de costos, montos invertidos, márgenes y ROI): solo con `products:view-cost` / `inventory-entries:cost-history` / `reports:read`. Si el usuario no tiene el permiso, **la API quita esos campos de la respuesta**: no basta con ocultarlos en la UI.
- `INVENTORY` envía `cost` al crear un producto y `unitCost` al registrar una entrada, pero no los recibe de vuelta (S-06).
- `SELLER` no ve costos, reportes ni ventas de otros vendedores (S-05).
- Las contraseñas se guardan con bcrypt; nunca se devuelven.

## Navegación por rol

El menú lateral muestra solo los módulos permitidos (detalle en `05-ui.md`). Una ruta sin permiso redirige al inicio con un aviso. Esto **complementa** a los guards de la API, no los sustituye.
