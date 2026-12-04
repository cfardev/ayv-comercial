---
id: T-012
title: Cola de autorización de descuentos (API + UI del Administrador)
status: done
phase: 2
depends_on: [T-011]
parallel_safe: true
touches:
  - apps/api/src/modules/sales/ (solo los endpoints authorize/reject y su service)
  - apps/client/src/modules/sales/authorization/ (nuevo)
  - apps/client/src/pages/sales-authorizations-page.tsx (nuevo)
  - apps/client/src/App.tsx (ruta /ventas/autorizaciones)
  - apps/client/src/pages/dashboard-home-page.tsx (widget)
requirements: [RF-8, RNF-6, D-05, BR-SAL-06, BR-SAL-07]
---

## Objetivo

Escenario «Autorizar descuento» (monografía, tabla 9) con la cola de pendientes (D-05).

## Contexto (leer antes)

- Monografía, tabla 9 (escenario «Autorizar descuento»), figura 25
- `specs/spec/03-business-rules.md` (BR-SAL-06, BR-SAL-07)
- `confirmSale(tx, …)` de T-011

## Alcance

**Incluye**
- `GET /api/sales/pending-authorization` (`sales:authorize`): ventas `PENDING_AUTHORIZATION`, de la más antigua a la más nueva, con las líneas que requieren autorización resaltadas.
- `POST /api/sales/:id/authorize`: en una transacción, verifica que siga pendiente (si no → 409), fija `authorizedById`/`authorizedAt` y llama a `confirmSale`. Sin existencias → 409 y la venta sigue pendiente (BR-SAL-07).
- `POST /api/sales/:id/reject` `{ reason }` (obligatorio, 5–300 caracteres): pasa a `IN_PROGRESS` y guarda `rejectionReason`.
- Concurrencia: dos admins aprobando a la vez no deben descontar dos veces (transición condicional `WHERE status = 'PENDING_AUTHORIZATION'`).
- UI `/ventas/autorizaciones` (solo ADMIN): lista o tarjetas con vendedor, cliente, total, descuento total y líneas con descuento > C$100 o mayoreo; acciones «Autorizar» y «Rechazar» (diálogo con el motivo). El inicio del ADMIN muestra el contador de pendientes con un enlace.

## Criterios de aceptación

- [ ] Test: autorizar descuenta el stock y deja la venta `CONFIRMED`.
- [ ] Test: autorizar dos veces la misma venta → la segunda da 409 y el stock se descuenta una sola vez.
- [ ] Test: rechazar sin motivo → 400; con motivo → `IN_PROGRESS`.
- [ ] Un `SELLER` recibe 403 en estos endpoints.
- [ ] `pnpm run verify` en verde.

## Notas de cierre

**Hecho (API, `modules/sales`)**
- `GET /api/sales/pending-authorization` (`sales:authorize`): ventas `PENDING_AUTHORIZATION` ordenadas por `createdAt` ascendente (y `id` para desempatar).
  - Paginado (`page`, `limit` de 10 por defecto y 100 como máximo, respuesta `PaginatedResult`), con el DTO nuevo `ListPendingSalesDto`.
  - Cada venta trae el mismo detalle que `GET /sales/:id`: vendedor, cliente, montos y líneas. En cada línea, `authorizationReason` (`DISCOUNT_OVER_LIMIT`, `WHOLESALE_DISCOUNT` o `null`) marca la que necesita autorización.
  - Declarado antes de `GET /sales/:id`.
- `POST /api/sales/:id/authorize` (`sales:authorize`, 200):
  - En una `$transaction` lee las `SaleItem` guardadas y llama a `confirmSale(tx, { id, items }, actor)` de T-011, sin duplicarla. `confirmSale` hace el cambio condicionado a `PENDING_AUTHORIZATION`, fija `authorizedById`/`authorizedAt` (el actor tiene `sales:authorize`) y `confirmedAt`, descuenta el stock y escribe los `EXIT`.
  - Venta que ya no está pendiente → 409 «La venta ya no está pendiente de autorización.». Sin existencias → 409 «Existencias insuficientes de … en ….»: la transacción se revierte y la venta sigue pendiente (BR-SAL-07). Id desconocido → 404.
  - Responde la venta confirmada.
- `POST /api/sales/:id/reject` (`sales:authorize`, 200) con `{ reason }`:
  - `RejectSaleDto`: recorta espacios y exige de 5 a 300 caracteres. Sin motivo → 400.
  - Un solo `updateMany` condicionado a `PENDING_AUTHORIZATION` pasa la venta a `IN_PROGRESS` y guarda `rejectionReason`. Así un rechazo no deshace una aprobación simultánea.
  - Si no afecta filas → 409, o 404 si la venta no existe. No toca el stock.
- El mensaje de 409 de `confirmSale` pasó a un helper `saleNotPending()`, que comparten la aprobación y el rechazo. Es el mismo texto.

**Hecho (cliente)**
- `modules/sales/authorization/` (nuevo):
  - `types/` (tipos de la cola y el esquema Zod del motivo).
  - `hooks/use-sale-authorizations.ts`:
    - `usePendingSales` se refresca cada 60 s, porque los vendedores agregan ventas a la cola en cualquier momento.
    - `useAuthorizeSale` invalida `["sales"]` (incluye la cola), `["alerts"]` (`alertsQueryKeyRoot`), `["inventory-stock"]` (`stockQueryKeyRoot`) y `["inventory-movements"]`.
    - `useRejectSale` invalida `["sales"]`.
    - Las dos invalidan también al fallar, porque un 409 quiere decir que la cola está desactualizada.
  - `components/`:
    - `PendingSaleCard`: cliente, vendedor, fecha, descuento total, total y todas las líneas. Las que requieren autorización van resaltadas en ámbar, con la insignia «Descuento mayor a C$100» o «Mayoreo con descuento». Botones «Autorizar» y «Rechazar».
    - `RejectSaleDialog`: motivo obligatorio con las mismas reglas que la API.
    - `PendingSalesWidget`: contador del inicio con enlace a la cola. Pide `limit=1` y usa `total`.
- `pages/sales-authorizations-page.tsx`: cola en tarjetas, con una sola columna en móvil (RNF-2) y la paginación de servidor de `DataTablePagination`. Si se atiende la última venta de la última página, vuelve a la página anterior.
- `App.tsx`: ruta `ventas/autorizaciones`, solo líneas nuevas. La restricción a ADMIN ya la daba `nav-items.ts` (`sales:authorize`) vía `ProtectedRoute`.
- `dashboard-home-page.tsx`: `<PendingSalesWidget />` arriba del de alertas. Solo líneas nuevas, y solo se ve con `sales:authorize`.

**Archivos**:
- API: `apps/api/src/modules/sales/{sales.controller.ts,sales.service.ts,dto/index.ts,dto/reject-sale.dto.ts,dto/list-pending-sales.dto.ts}`; tests en `sales.service.spec.ts` y `sales.controller.spec.ts`.
- Cliente: `apps/client/src/modules/sales/authorization/**`, `apps/client/src/pages/sales-authorizations-page.tsx`, `apps/client/src/App.tsx` y `apps/client/src/pages/dashboard-home-page.tsx`.
- No se tocó nada fuera de `touches`. Sin migraciones.

**Decisiones menores**
- Todas las líneas de la venta se muestran (no solo las marcadas) para que el ADMIN tenga el contexto; las marcadas resaltan.
- «Autorizar» no pide confirmación; solo «Rechazar» abre diálogo, como dice el ticket.
- La cola ordena por `createdAt`: una venta reenviada tras un rechazo conserva su antigüedad y queda adelante.
- `authorize` lee las líneas antes de que `confirmSale` bloquee la fila. Las líneas solo cambian en `IN_PROGRESS`. Para que se usaran líneas viejas, alguien tendría que rechazar la venta y el vendedor reenviarla en los milisegundos entre esas dos sentencias (la transacción expira a los 5 s), así que no se agregó un `SELECT … FOR UPDATE`.

**Verificación**
- Tests nuevos: API +19 (259 en total) y cliente +7 (77 en total).
  - Service:
    - autorizar descuenta las líneas guardadas, deja `CONFIRMED` con autorizador y escribe `EXIT`;
    - dos aprobaciones simultáneas sobre una fila simulada con estado → una pasa y la otra da 409, con el stock descontado una vez;
    - BR-SAL-07: sin stock → 409 y ninguna escritura fuera de la transacción;
    - 404;
    - BR-SAL-06: rechazar → `IN_PROGRESS` con el motivo y sin tocar stock; rechazar una venta que ya no está pendiente → 409, y una desconocida → 404;
    - D-05: la cola filtra por estado, ordena de la más antigua a la más nueva, pagina y marca `authorizationReason`.
  - Controller:
    - guard real: ADMIN pasa; SELLER, INVENTORY y BILLING → 403 en los 3 endpoints;
    - `RejectSaleDto`: sin motivo, con 4 caracteres tras recortar o con 301 → 400; uno válido se recorta.
  - Cliente: esquema Zod del motivo y `PendingSaleCard` (insignias por motivo, línea sin motivo sin resaltar, callbacks, botones deshabilitados mientras se aprueba).
- **Postgres 17.5 real, local y desechable** (binarios de `embedded-postgres` dentro del worktree, puerto 54329, `.env` desenlazado durante la prueba para no alcanzar producción). Se aplicó `migrate deploy`, sin `prisma:seed`. La API compilada pasó 38/38 comprobaciones por HTTP:
  - SELLER → 403 en los 3 endpoints;
  - la cola sale en orden, con `DISCOUNT_OVER_LIMIT` y `WHOLESALE_DISCOUNT`;
  - dos ADMIN aprobando la misma venta a la vez → 200 + 409, con el stock bajado en 1, un solo `EXIT` y el autorizador fijado;
  - rechazos: sin motivo, con 4 caracteres o con 301 → 400; con motivo → `IN_PROGRESS` con el motivo recortado; rechazar otra vez o aprobar una rechazada → 409; id desconocido → 404;
  - el reenvío (PUT de T-011) confirma la venta rechazada;
  - aprobar sin existencias → 409, y la venta sigue pendiente sin `confirmedAt` ni movimientos; luego se puede rechazar;
  - **carrera**: 10 ventas pendientes de [Refrigeradora × 1 + Licuadora × 2], con las líneas en órdenes alternados y 3 refrigeradoras en stock, aprobadas 2 veces cada una a la vez (20 solicitudes) → 3 × 200 y 17 × 409. No hubo 500 ni deadlocks (revisados los logs de la API y de Postgres). La refrigeradora queda en 0, las licuadoras bajan exactamente 6, hay 6 movimientos y ningún stock negativo.
- UI en el navegador a 375 px contra esa API: el widget del inicio («8 ventas pendientes»), la cola con las insignias, el rechazo (validación del motivo y aviso), aprobar sin stock (aviso de 409, la venta sigue en la cola) y aprobar con stock (aviso de éxito; la tarjeta desaparece y el contador baja). La prueba encontró que la paginación decía «8 venta pendientes»; se corrigió (`itemLabel="venta"`).
- La base, la API y Vite locales quedaron detenidos y su carpeta, borrada.
- `pnpm run verify` en verde.

**Pendientes**
- T-013: si su listado usa la raíz `["sales"]`, aprobar o rechazar ya lo refresca. Conviene que también invalide `["sales"]` al registrar o reenviar, así la cola y el contador del inicio se actualizan solos.
- T-020: documentar los 3 endpoints, los 409 y `RejectSaleDto`.
