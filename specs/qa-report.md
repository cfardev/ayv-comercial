# Informe de QA final (T-021)

Fecha: 04/12/2026. Base: `main` en `008b606` más las correcciones de este ticket. Todo se probó contra una base desechable local; **nada se escribió en la base de producción**.

## Resumen

- **Un defecto crítico de seguridad encontrado y corregido**: con el header `uploadthing-hook: callback`, cualquiera podía llamar a los 65 endpoints de la API **sin token** (usuarios, clientes, facturas, reportes con costos y altas). Producción lo tiene hasta que se despliegue esta corrección. Ver [defectos](#defectos-encontrados-y-corregidos).
- 12 RF y 9 RNF con evidencia y resultado OK después de las correcciones.
- Permisos: la matriz de la spec coincide con la API en las 256 combinaciones rol × endpoint; **0 fugas de costo**; todo endpoint tiene guard de permiso, salvo 3 que solo piden token por diseño.
- Integridad (RNF-6): 4 fallos forzados a mitad de operación (venta, autorización, factura, entrada) sin estados parciales; altas simultáneas duplicadas dan 409.
- Rendimiento (RNF-3): con 1 001 productos y ~5 000 ventas, la operación más lenta (ROI de un año) tarda 225 ms en el p95. Buscar, vender y facturar tardan menos de 15 ms en el p95, medido en local.
- Móvil (RNF-2): 31 pantallas más el menú a 375 px, sin scroll horizontal, en Chromium, Chrome 154 y Firefox 159. Edge 158 probado con humo.
- 13 pendientes conocidos revisados: 8 corregidos, 1 no era un defecto, 3 pasan a los tickets T-022 y T-023, y 1 queda como riesgo operativo (contraseñas del seed en producción).
- `pnpm run verify` en verde: API 344 tests, cliente 145.

## Entorno de prueba

| Pieza | Detalle |
|-------|---------|
| Base | PostgreSQL 17.5 real (binarios de `@embedded-postgres/linux-x64`) en `127.0.0.1:54350`, base `ayv_qa`, con varios backends (no PGlite) |
| Esquema y datos | `prisma migrate deploy` + `prisma/seed.ts` con `DATABASE_URL` explícita. Los scripts se niegan a correr si la URL contiene `rlwy`/`railway` o no es local |
| API | `apps/api/dist/src/main.js` compilada, `NODE_ENV=production`, puerto 4321. Sirve también el cliente compilado (como Railway) |
| Cliente | `vite build` con `NODE_ENV=production` (el mismo bundle de 1,67 MB que sirve producción) |
| Navegadores | Chromium 1255 y Firefox 159 (Playwright 1.65.2), Google Chrome 154 (Linux) y Microsoft Edge 158 (Windows, headless) |
| Volumen (RNF-3) | 1 001 productos, 2 002 filas de existencias, 200 clientes, 990 entradas, ~5 030 ventas (10 000 líneas), ~3 030 facturas y 10 000 movimientos, generados con `specs/qa/scripts/perf-seed.sql` |

**Cómo repetirlo**: `cd specs/qa/scripts && npm i --no-package-lock`, luego desde la raíz `pnpm run build && bash specs/qa/scripts/run-all.sh`. El script crea la base, migra, siembra, arranca la API, corre todo y lo apaga al final. Salida de la última corrida: [`qa/run-all.log`](qa/run-all.log) (83 comprobaciones de API y 38 de UI por navegador, todas OK).

## RF y RNF → evidencia

| Req. | Qué se comprobó | Evidencia | Resultado | Ticket |
|------|-----------------|-----------|:---------:|--------|
| RF-1 Acceso con credenciales y rol | Login de los 4 usuarios; los permisos que devuelve el login son iguales a la matriz de la spec; menú por rol igual a `05-ui.md`; una ruta sin permiso redirige al inicio; `/api/auth/me` con el token de un usuario desactivado da 401 | `perms.mjs`, `tour.mjs` (menús), `e2e.mjs`; [inicio admin](qa/inicio-admin.png), [vendedor](qa/inicio-vendedor.png), [inventario](qa/inicio-inventario.png), [facturador](qa/inicio-facturador.png), [login](qa/login.png) | OK (corregido `/me`) | T-022 (límite de intentos por IP) |
| RF-2 Gestión de usuarios | ADMIN crea y desactiva un usuario; `users:*` solo para ADMIN (los demás reciben 403); pantalla a 375 px | `e2e.mjs`, `perms.mjs`; [usuarios](qa/usuarios.png) | OK | T-022 (regla del último admin atómica) |
| RF-3 Gestión de clientes | Alta de persona natural (SELLER) y de empresa (BILLING); editar una empresa conserva el tipo y muestra el RUC; la edición sobrevive a una recarga | `e2e.mjs`, `tour.mjs`; [clientes](qa/clientes.png), [nuevo](qa/cliente-nuevo.png), [editar empresa](qa/cliente-editar-empresa.png) | OK (corregido) | — |
| RF-4 Gestión de productos (2 bodegas, costo solo admin) | Sin `cost` para SELLER, INVENTORY y BILLING en listados y detalle; ADMIN sí lo recibe; código de barras duplicado en paralelo → 409 | `perms.mjs`, `integrity.mjs`; [productos](qa/productos.png), [nuevo](qa/producto-nuevo.png), [editar](qa/producto-editar.png) | OK | — |
| RF-5 Entradas con historial de costos | Entrada en 2 bodegas; existencias suben; `Product.cost` toma el último costo (BR-INV-04); INVENTORY no recibe `unitCost`/`totalCost`; el historial de costos es solo para ADMIN | `e2e.mjs`, `perms.mjs`; [entradas](qa/entradas.png), [nueva](qa/entrada-nueva.png), [detalle](qa/entrada-detalle.png) | OK | — |
| RF-6 Consulta de existencias | SELLER busca un producto y ve las existencias por bodega sin costo | `e2e.mjs`; [existencias](qa/existencias.png) | OK | — |
| RF-7 Ventas con descuento de inventario | Venta normal → `CONFIRMED`, existencias de 10 a 8 y movimiento `EXIT` 10→8 en la misma transacción; Enter en el buscador elige el producto | `e2e.mjs`, `tour.mjs`; [nueva venta](qa/venta-nueva.png), [ventas](qa/ventas-admin.png), [ventas 1280 px](qa/ventas-admin-1280.png) | OK (corregido Enter) | — |
| RF-8 Descuentos y autorización | Descuento de 150 → pendiente sin tocar existencias → rechazo con motivo → corrección (120) → pendiente → autorización → `CONFIRMED` y salida de bodega; «Autorizar» pide confirmación | `e2e.mjs`; [cola](qa/autorizaciones.png), [confirmación](qa/autorizar-confirmacion.png), [venta rechazada](qa/venta-detalle-rechazada.png) | OK (corregido) | — |
| RF-9 Facturación correlativa sin anulación | Facturas 000001 y 000002; IVA 15 % (BR-FAC-04); segunda factura de la misma venta → 409; una venta rechazada no se factura; no hay PUT ni DELETE de facturas | `e2e.mjs`, `integrity.mjs`; [facturación](qa/facturacion.png), [impresión](qa/factura-impresion.png) | OK | — |
| RF-10 Alertas de bajo inventario | Umbral 2, venta de 3 a 2 → aparece la alerta de Bodega 1 y el contador sube en 1; INVENTORY la ve sin costo | `e2e.mjs`; [alertas](qa/alertas.png) | OK | — |
| RF-11 Reportes | Los 4 reportes del periodo con valores esperados (A = 3 unidades; vendedor = 3 ventas; menos vendidos con productos en 0; ROI de 2 entradas); pantalla a 375 px | `e2e.mjs`, `perf.mjs`; [reportes](qa/reportes.png) | OK, con observación | T-023 (lista completa de «menos vendidos») |
| RF-12 Gestión de proveedores | Proveedor duplicado en paralelo → 409; la edición sobrevive a una recarga; Enter en el selector de proveedor de la entrada | `integrity.mjs`, `tour.mjs`; [proveedores](qa/proveedores.png), [nuevo](qa/proveedor-nuevo.png), [editar](qa/proveedor-editar.png), [marcas](qa/marcas.png) | OK (corregido) | — |
| RNF-1 Usabilidad | Textos en español; confirmación antes de acciones irreversibles; Enter elige el primer resultado en los 5 buscadores con búsqueda en el servidor | `tour.mjs`, tests `use-command-value.test.tsx` y `customer-form.test.tsx` | OK (corregido) | — |
| RNF-2 Móvil primero | 31 pantallas y el menú lateral a 375 × 812: `scrollWidth` = 375 en todas y sin errores de consola, en 3 navegadores | `tour.mjs`, capturas de esta tabla, [menú móvil](qa/menu-movil-admin.png) | OK | — |
| RNF-3 < 2 s y paginación | Tabla de [rendimiento](#rendimiento-rnf-3); los listados están paginados en el servidor | `perf.mjs` | OK | T-024 (bundle de 1,67 MB) |
| RNF-4 Seguridad | Sin token, los 65 endpoints no públicos dan 401, también con el header de UploadThing; en producción un 500 ya no expone el error interno; las contraseñas se guardan con bcrypt (T-005) | `perms.mjs`, `integrity.mjs`, `catch-everything.filter.spec.ts`, `is-uploadthing-hook-request.spec.ts` | OK (corregido crítico) | T-022 |
| RNF-5 Confidencialidad de costos | Se buscaron `cost`, `unitCost`, `totalCost`, `invested`, `recovered`, `margin`, `previousCost` y `newCost` en todo GET permitido a SELLER, INVENTORY y BILLING, más 13 variantes de listado y detalle: 0 apariciones. Control positivo: ADMIN sí recibe `cost` | `perms.mjs` | OK | — |
| RNF-6 Integridad transaccional | [4 fallos forzados](#integridad-rnf-6) sin estados parciales; 30 altas duplicadas simultáneas → 3 × 201 y 27 × 409; ningún stock negativo | `integrity.mjs` | OK | — |
| RNF-7 | Disponibilidad: «El sistema estará disponible en horario laboral del negocio mediante conexión a internet» (monografía, Tabla 2, 7.7.2) | App desplegada en Railway (`https://ayv-comercial.up.railway.app`, servicio `app`, región us-west2) con healthcheck en cada deploy; cada push a `main` despliega solo y los deploys de T-002…T-021 terminaron en SUCCESS. La monografía no fija un porcentaje ni un horario exacto. | OK | — |
| RNF-8 Navegadores | Recorrido completo en Chromium, Chrome 154 y Firefox 159 (38/38 en cada uno). Edge 158: login y 3 pantallas con sesión | [Chrome](qa/navegador-chrome-venta-nueva.png), [Firefox](qa/navegador-firefox-venta-nueva.png), [Edge login](qa/navegador-edge-login.png), [Edge facturación](qa/navegador-edge-facturacion.png), [Edge reportes](qa/navegador-edge-reportes.png), [Edge venta](qa/navegador-edge-venta-nueva.png) | OK | — |
| RNF-9 Mantenibilidad y documentación | `docs/index.html` (T-020) actualizado con los cambios de este ticket (409 en carreras, 500 en producción, `/me` y el header de UploadThing); `pnpm run verify` en verde; scripts de QA que se pueden volver a correr | `docs/index.html`, `specs/qa/scripts/` | OK | — |

## Permisos

- **Guards**: los 68 handlers de los 15 controllers se revisaron automáticamente (`perms.mjs`). 64 tienen `PermissionsGuard` + `@RequirePermissions`; `POST /api/auth/login` es `@Public`; `GET /api`, `GET /api/auth/me` y `GET /api/auth/roles` solo piden token, por diseño (salud, perfil propio y nombres de roles).
- **Matriz**: con cada uno de los 4 usuarios se llamó a cada endpoint (256 combinaciones). Donde la spec no da el permiso, la respuesta fue 403; donde lo da, nunca fue 403. Los permisos del login coinciden con la matriz (43, 9, 21 y 8).
- **Menús**: el menú de cada rol a 1280 px es exactamente el de `05-ui.md`. `vendedor` en `/usuarios` vuelve a `/`.
- **Costos**: 0 fugas (ver RNF-5). Los reportes, que sí muestran montos invertidos, son solo para ADMIN.

## Flujos de punta a punta

`e2e.mjs`, 44 comprobaciones, todas OK: entrada → existencias → venta normal → factura 000001; venta con descuento alto → rechazo → corrección → autorización → factura 000002; umbral y alerta tras una venta; los 4 reportes del día; kardex con 2 `ENTRY` y 2 `EXIT`; kardex de un producto desactivado; token de un usuario desactivado.

## Integridad (RNF-6)

`integrity.mjs`. Un trigger de la base local hace fallar una escritura a mitad de la transacción. Después se compara una foto de la base (ventas, líneas, movimientos, facturas, secuencia, entradas, existencias y costos) tomada antes y después.

| Fallo forzado | Resultado |
|---------------|-----------|
| Venta de 2 líneas: falla el movimiento de la segunda, después de descontar la primera | 500 con «Error interno del servidor»; base idéntica (sin venta, líneas, movimientos ni descuento parcial) |
| Autorización: falla el movimiento de la segunda línea | 500; la venta sigue `PENDING_AUTHORIZATION` sin `confirmedAt` ni autorizador; existencias intactas. Sin el fallo, la misma autorización confirma |
| Factura: falla el `INSERT` después del `UPDATE` de la secuencia | 500; `last_value` sin cambio y la venta sigue `CONFIRMED`. La siguiente factura toma el número siguiente, sin hueco |
| Entrada de 2 líneas: falla el movimiento de la segunda | 500; sin entrada; existencias y `Product.cost` intactos |
| 10 + 10 + 10 altas simultáneas del mismo proveedor, código de barras y marca | 1 × 201 y 9 × 409 en cada caso, ningún 500 |

## Rendimiento (RNF-3)

`perf.mjs`: peticiones en serie, 3 de calentamiento y 20 medidas. Se midió en local (API compilada y Postgres en la misma máquina), así que **no incluye la latencia de red hasta Railway** (us-west2), que suma del orden de 100 a 200 ms por petición desde Nicaragua (estimado). Los términos de búsqueda coinciden con productos del volumen (p. ej. 99 «Refrigeradora modelo N»), así que cada búsqueda devuelve filas. Los números son los de la última corrida ([`qa/run-all.log`](qa/run-all.log)).

| Operación | p50 (ms) | p95 (ms) | máx (ms) |
|---|--:|--:|--:|
| Búsqueda de productos en la venta (`GET /api/stock?search`) | 4 | 5 | 5 |
| Búsqueda en Productos (`GET /api/products?search`) | 4 | 6 | 6 |
| Registro de una venta (`POST /api/sales`, 2 líneas) | 12 | 14 | 14 |
| Emisión de una factura (`POST /api/invoices`) | 8 | 14 | 14 |
| Listado de ventas ADMIN | 10 | 11 | 11 |
| Búsqueda de factura por número | 2 | 3 | 3 |
| Kardex | 6 | 7 | 7 |
| Alertas | 13 | 19 | 19 |
| Reporte más vendidos, 1 año | 20 | 25 | 25 |
| Reporte menos vendidos, 1 año | 19 | 37 | 37 |
| Reporte ventas por vendedor, 1 año | 5 | 6 | 6 |
| Reporte ROI por entrada (FIFO), 1 año | 202 | 225 | 225 |

Observaciones:
- Lo más lento es el ROI de un año, que devuelve unas 990 filas (~290 kB) sin paginar. Sigue lejos de 2 s.
- `GET /api/alerts/low-stock` y los reportes no se paginan. Su tamaño depende de los productos con umbral o de las filas del periodo, así que no se convirtió en ticket.
- La primera carga del cliente descarga un solo bundle de 1,67 MB (513 kB gzip), en local y en producción → T-024.

## Móvil (RNF-2) y navegadores (RNF-8)

`tour.mjs` entra con el usuario de cada rol a 375 × 812, abre cada pantalla, mide `document.documentElement.scrollWidth` y junta los errores de consola. Resultado: 38/38 en Chromium, Chrome y Firefox. La única excepción conocida es un 401 de UploadThing en la consola de Nuevo y Editar producto (el logo de Marcas usa el mismo hook), que no afecta el uso (→ T-024).

| Pantalla | Rol | Captura |
|----------|-----|---------|
| Inicio de sesión | — | [login](qa/login.png) |
| Inicio | los 4 | [admin](qa/inicio-admin.png), [vendedor](qa/inicio-vendedor.png), [inventario](qa/inicio-inventario.png), [facturador](qa/inicio-facturador.png) |
| Menú lateral (drawer) | admin | [menú](qa/menu-movil-admin.png) |
| Ventas, nueva venta, detalle | admin, vendedor | [ventas](qa/ventas-admin.png), [nueva](qa/venta-nueva.png), [detalle](qa/venta-detalle-rechazada.png) |
| Autorizaciones y confirmación | admin | [cola](qa/autorizaciones.png), [confirmar](qa/autorizar-confirmacion.png) |
| Facturación e impresión | facturador | [facturación](qa/facturacion.png), [impresión](qa/factura-impresion.png) |
| Clientes, nuevo, editar | facturador, vendedor | [lista](qa/clientes.png), [nuevo](qa/cliente-nuevo.png), [editar](qa/cliente-editar-empresa.png) |
| Existencias | vendedor | [existencias](qa/existencias.png) |
| Productos, nuevo, editar | inventario | [lista](qa/productos.png), [nuevo](qa/producto-nuevo.png), [editar](qa/producto-editar.png) |
| Entradas, nueva, detalle | inventario | [lista](qa/entradas.png), [nueva](qa/entrada-nueva.png), [detalle](qa/entrada-detalle.png) |
| Movimientos | inventario | [kardex](qa/movimientos.png) |
| Alertas | admin | [alertas](qa/alertas.png) |
| Proveedores, nuevo, editar | inventario | [lista](qa/proveedores.png), [nuevo](qa/proveedor-nuevo.png), [editar](qa/proveedor-editar.png) |
| Marcas | inventario | [marcas](qa/marcas.png) |
| Reportes | admin | [reportes](qa/reportes.png) |
| Usuarios | admin | [usuarios](qa/usuarios.png) |

**Edge**: Edge corre en Windows y su puerto de depuración no se alcanza desde WSL, así que se probó con `msedge.exe --headless --screenshot` y `--dump-dom` contra la API local, con un perfil propio que ya se borró. El login se renderiza (React montado) y una página auxiliar del mismo origen (`qa-login.html`, solo en `dist/` durante la prueba y ya eliminada) inició sesión y abrió Nueva venta, Facturación y Reportes. Edge usa el mismo motor (Chromium) que el recorrido completo.

## Defectos encontrados y corregidos

| # | Severidad | Defecto | Corrección | Prueba |
|---|-----------|---------|------------|--------|
| 1 | **Crítica** | `JwtAuthGuard` y `PermissionsGuard` dejaban pasar **cualquier** petición con `uploadthing-hook: callback` o `error`. Sin token se leían usuarios, clientes, facturas y reportes, y se podía escribir. Comprobado en local: `GET /api/users` devolvió la lista de usuarios. Producción tiene el mismo código (inferido; no se probó contra producción) | `isUploadThingHookRequest` exige además la ruta `/api/uploadthing` (`apps/api/src/auth/utils/is-uploadthing-hook-request.ts` y los 2 guards) | `is-uploadthing-hook-request.spec.ts`; `perms.mjs`: 0 endpoints abiertos con el header (antes 65) |
| 2 | Media | En producción, un 500 devolvía el mensaje interno (p. ej. «Cannot read properties of undefined (reading 'roleSlug')»), y una carrera de duplicados daba 500 en vez de 409 | `CatchEverythingFilter`: P2002 → 409 «Ya existe un registro con esos datos.»; en producción, el mensaje de un 500 es «Error interno del servidor» | `catch-everything.filter.spec.ts`; `integrity.mjs` |
| 3 | Media | Editar un cliente empresa mostraba el tipo vacío y los campos de persona natural. Causa: el Select de Radix llama a `onValueChange("")` cuando `form.reset` cambia el valor | `customer-form.tsx` ignora el valor vacío | `customer-form.test.tsx` (falla sin la corrección) |
| 4 | Media | Enter no elegía el resultado al cambiar la búsqueda en el buscador de productos de la venta (T-013). Causa: cmdk conserva el elemento resaltado anterior cuando llegan resultados nuevos. Afecta a los 5 buscadores con búsqueda en el servidor | Hook `useCommandValue` (`apps/client/src/hooks/use-command-value.ts`) en `product-picker`, `customer-picker`, `supplier-picker`, `brand-combobox` y `product-combobox` | `use-command-value.test.tsx` (falla sin la corrección); probado en el navegador con productos y proveedores |
| 5 | Media | «Autorizar» confirmaba la venta sin preguntar, y una venta confirmada no se anula (BR-SAL-08) | `ConfirmDialog` con el cliente, el total y el aviso «no se puede anular» | [captura](qa/autorizar-confirmacion.png) |
| 6 | Baja | Un token emitido antes de desactivar al usuario seguía sirviendo en `/api/auth/me` | `AuthService.getMe` da 401 a un usuario inactivo | `auth.service.spec.ts`; `e2e.mjs` |
| 7 | Baja | Editar cliente o proveedor perdía los datos al recargar (T-006) | `useCustomer`/`useSupplier` toman los datos del estado del router y los vuelven a pedir por id | `tour.mjs` (recarga) |
| 8 | Baja | El kardex ocultaba los movimientos de productos desactivados (T-016, S-07) | El cliente pide `includeInactiveProducts=true` | `use-inventory-movements.export.spec.ts`; `e2e.mjs` |
| 9 | Baja | `pnpm start` en local no servía el cliente: la API buscaba `dist/client` y Vite compila a `apps/client/dist`. Railway no se ve afectado porque su build copia la carpeta | `CLIENT_DIST_PATH` apunta a `apps/client/dist` (en Railway esa carpeta también existe) | `GET /` → 200 con la API compilada |
| 10 | Baja | `.env.example` usaba el puerto 5432 y `docker-compose`/`README` usan 5433 | `.env.example` con 5433 | — |

## Pendientes conocidos revisados

| Pendiente (ticket de origen) | Estado |
|------------------------------|--------|
| Cliente empresa sale con el tipo vacío al editar (aviso del orquestador) | Corregido (#3) |
| Enter en el buscador de productos de la venta; revisar proveedores (T-013) | Corregido en los 5 buscadores (#4) |
| «Autorizar» sin confirmación; una venta confirmada no se anula (T-012) | Corregido (#5). Que no se anule es la regla BR-SAL-08 |
| Token de usuario desactivado en `/api/auth/me` (T-005) | Corregido (#6) |
| `ThrottlerModule` sin `ThrottlerGuard` (T-004) | **T-022**: necesita `trust proxy` y confirmar en Railway cuántos saltos hay, o todos los usuarios compartirían el cupo |
| Puerto 5432 vs 5433 (T-020) | Corregido (#10) |
| Altas concurrentes duplicadas → 500 (T-007/T-008) | Corregido (#2) |
| Edición de cliente o proveedor pierde los datos al recargar (T-006) | Corregido (#7) |
| Reporte de productos limitado a 20 (T-019) | **T-023** |
| jsPDF borra el «—» del PDF de movimientos (T-019) | **No es un defecto**: jsPDF escribe el byte `0x97` con `/Encoding /WinAnsiEncoding`, que es el «—» en esa codificación (revisado en el PDF generado) |
| El kardex oculta productos desactivados (T-016) | Corregido (#8) |
| Regla del último admin no atómica (T-005) | **T-022** |
| Usuarios del seed con contraseña de desarrollo en producción (aviso del orquestador) | Riesgo (abajo); no se tocó producción |

## Pendientes convertidos en ticket

| Ticket | Qué |
|--------|-----|
| [T-022](tickets/T-022-harden-login-and-users.md) | `ThrottlerGuard` en el login con `trust proxy`; regla del último administrador dentro de una transacción con lock |
| [T-023](tickets/T-023-full-product-movement-report.md) | «Productos menos vendidos» con la lista completa y exportación completa |
| [T-024](tickets/T-024-client-build-polish.md) | Rutas con `React.lazy` (bundle de 1,67 MB); `vite build` local en modo desarrollo por el `NODE_ENV` del `.env`; 401 de UploadThing en consola |

## Riesgos

- **Hasta desplegar esta corrección, producción tiene abierta la API sin token** (defecto #1). Conviene hacer push de este ticket cuanto antes y, como no se puede saber si alguien lo usó, revisar los logs de Railway en busca de peticiones con el header `uploadthing-hook` fuera de `/api/uploadthing`.
- Producción conserva los 4 usuarios del seed con la contraseña de desarrollo `Ayv12345`, que está escrita en el `README.md` de un repo público o compartido. El administrador debería cambiarlas desde «Restablecer contraseña» (T-005), o desactivar los usuarios que no se usen.
- Ocultar el mensaje interno de un 500 depende de que Railway tenga `NODE_ENV=production`. El bundle de producción no trae React Query Devtools, lo que indica que sí (inferido).
- `CLIENT_DIST_PATH` cambió a `apps/client/dist`. El build de Railway compila ahí antes de copiar a `dist/client`, así que la carpeta existe en el contenedor. Si no existiera, el healthcheck de `/` fallaría y Railway mantendría el despliegue anterior.

## Preguntas abiertas

- ~~**RNF-7**~~: resuelta. El texto está en la Tabla 2 (7.7.2) de la monografía y se evaluó arriba.
