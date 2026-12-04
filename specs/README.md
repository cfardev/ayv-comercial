# specs — Especificaciones y tickets

Plan de construcción del sistema de A&V Comercial a partir de la monografía. Lo ejecuta el skill **`orchestrate-tickets`** (`.agents/skills/orchestrate-tickets/SKILL.md`), con el patrón orquestador–trabajador: la conversación principal orquesta y cada ticket lo implementa un agente trabajador limitado al alcance de ese ticket.

## Estructura

```
specs/
├── README.md            ← este archivo: tablero y reglas de ejecución
├── spec/                ← especificaciones (fuente de verdad para los trabajadores)
│   ├── 00-overview.md       visión, trazabilidad RF→ticket, decisiones (D-xx) y supuestos (S-xx)
│   ├── 01-domain-model.md   schema Prisma objetivo y diagramas de estado
│   ├── 02-roles-permissions.md  4 roles, matriz de permisos, confidencialidad de costos
│   ├── 03-business-rules.md     reglas BR-xxx (inventario, ventas, facturas, alertas, reportes)
│   ├── 04-conventions.md        patrones de API, cliente, tests y definición de terminado
│   └── 05-ui.md                 menú por rol y pantallas
└── tickets/             ← una tarea por archivo: T-NNN-slug.md
```

Prioridad cuando algo choca: `CLAUDE.md` / `AGENTS.md` > `specs/spec/*` > ticket > monografía.

## Estados

`todo` → `in-progress` → `review` → `done`. También `blocked` (con el motivo en "Notas de cierre"). Solo el orquestador cambia el estado, tanto en el frontmatter del ticket como en este tablero.

## Tablero

| Ticket | Título | Fase | Depende de | Paralelo | Estado |
|--------|--------|:----:|------------|:--------:|--------|
| [T-001](tickets/T-001-remove-out-of-scope-modules.md) | Eliminar módulos fuera del diseño | 0 | — | no | done |
| [T-002](tickets/T-002-rebaseline-schema.md) | Rehacer schema + migración inicial + seed | 0 | T-001 | no | done |
| [T-003](tickets/T-003-roles-permissions-navigation.md) | Permisos de 4 roles, costos y menú | 0 | T-002 | no | done |
| [T-004](tickets/T-004-auth-username-login.md) | Login con nombre de usuario | 1 | T-003 | sí | done |
| [T-005](tickets/T-005-users-management.md) | Gestión de usuarios | 1 | T-004 | sí | done |
| [T-006](tickets/T-006-customers.md) | Gestión de clientes | 1 | T-003 | sí | done |
| [T-007](tickets/T-007-suppliers.md) | Gestión de proveedores | 1 | T-003 | sí | done |
| [T-008](tickets/T-008-products.md) | Gestión de productos | 1 | T-003 | sí | done |
| [T-009](tickets/T-009-stock-query.md) | Consulta de existencias | 1 | T-008 | sí | done |
| [T-010](tickets/T-010-inventory-entries.md) | Entradas de mercancía e historial de costos | 1 | T-007, T-008, T-009 | sí | done |
| [T-011](tickets/T-011-sales-api.md) | API de ventas | 2 | T-006, T-009, T-010 | sí | done |
| [T-012](tickets/T-012-discount-authorization.md) | Autorización de descuentos | 2 | T-011 | sí | done |
| [T-013](tickets/T-013-sales-ui.md) | UI de ventas | 2 | T-011 | sí | done |
| [T-014](tickets/T-014-invoicing-api.md) | API de facturación | 2 | T-011 | sí | done |
| [T-015](tickets/T-015-invoicing-ui-print.md) | UI de facturación e impresión | 2 | T-014 | sí | done |
| [T-016](tickets/T-016-inventory-movements.md) | Kardex de movimientos | 3 | T-010, T-011 | sí | done |
| [T-017](tickets/T-017-low-stock-alerts.md) | Alertas de bajo inventario | 3 | T-009 | sí | done |
| [T-018](tickets/T-018-reports-api.md) | API de reportes | 3 | T-010, T-011 | sí | done |
| [T-019](tickets/T-019-reports-ui-export.md) | UI de reportes y exportación | 3 | T-018 | sí | done |
| [T-020](tickets/T-020-api-docs.md) | Documentación de la API | 4 | T-012, T-014, T-016, T-017, T-018 | sí | done |
| [T-021](tickets/T-021-final-qa.md) | QA final contra RF/RNF | 4 | todos | no | done |
| [T-022](tickets/T-022-harden-login-and-users.md) | Límite de login por IP y último admin atómico | 4 | T-021 | sí | done |
| [T-023](tickets/T-023-full-product-movement-report.md) | Reporte de productos con lista completa | 4 | T-021 | sí | done |
| [T-024](tickets/T-024-client-build-polish.md) | Pulido del cliente (bundle, build, consola) | 4 | T-021 | sí | todo |

## Tandas sugeridas

Calculadas con las dependencias y los `touches` de cada ticket. El orquestador las recalcula si algo cambia.

| Tanda | Tickets | Modo |
|:-----:|---------|------|
| 1 | T-001 | solo |
| 2 | T-002 | solo (incluye el reinicio de la base de Railway, con confirmación del usuario) |
| 3 | T-003 | solo |
| 4 | T-004, T-006, T-007, T-008 | paralelo |
| 5 | T-005, T-009 | paralelo |
| 6 | T-010, T-017 | paralelo |
| 7 | T-011 | solo (núcleo transaccional) |
| 8 | T-012, T-013, T-014, T-016, T-018 | paralelo |
| 9 | T-015, T-019 | paralelo |
| 10 | T-020 | solo |
| 11 | T-021 | solo |
| 12 | T-022, T-023, T-024 | paralelo |

## Reglas de paralelismo (D-11)

Dos tickets corren en paralelo solo si se cumplen **todas** estas condiciones:

1. Ambos tienen `parallel_safe: true` y todas sus dependencias están en `done`.
2. Sus `touches` no se solapan, **salvo** en los archivos de registro: `apps/api/src/app.module.ts`, `apps/client/src/App.tsx`, `apps/client/src/layouts/dashboard-layout.tsx`, `apps/client/src/pages/dashboard-home-page.tsx`, `apps/api/src/auth/permissions/*` y `apps/client/src/lib/permission-keys.ts`. En esos archivos solo se agregan líneas, y el orquestador resuelve los conflictos al integrar.
3. Ninguno de los dos toca `apps/api/prisma/` (schema, migraciones o seed). Un ticket que descubre que necesita una migración se detiene y avisa: el orquestador lo pasa a modo solo.

Cada trabajador en paralelo trabaja en su propio worktree. El orquestador integra uno por uno sobre `main` (rebase), corre `pnpm run verify` y hace commit y push (D-12).
