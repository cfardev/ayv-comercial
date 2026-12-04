# 00 — Visión general y decisiones

## Fuente de verdad

La monografía *"Sistema de información web de gestión de inventario y facturación para Distribuidora A&V Comercial"* (13/08/2026) es el diseño del sistema. Secciones que importan para construir:

| Sección | Contenido |
|---------|-----------|
| 7.4 | Políticas (cambios, precios y descuentos, inventario, facturación) |
| 7.6 | Procesos de negocio (consulta de existencias, venta, facturación, entrada de mercancía) |
| 7.7 | RF-1 … RF-12 y RNF-1 … RNF-9 |
| 9.1 | Actores ACT-01 … ACT-04 |
| 9.2.1 + Anexo C | Casos de uso (plantillas de Coleman) |
| 9.2.3 | Diagramas de estado (entidades activables, existencias, venta) |
| 9.3 | Modelo de contenido (clases) |
| 9.4 / 9.5 + Anexos E/F | Navegación y presentación |
| 9.7 | Arquitectura (React + NestJS + Prisma + PostgreSQL, JWT, transacciones) |

Las especificaciones de esta carpeta traducen ese diseño al código real del repo. **Si un ticket y la monografía chocan, manda la spec** (aquí ya están resueltas las ambigüedades).

## Requerimientos → tickets

| Req. | Descripción corta | Tickets |
|------|-------------------|---------|
| RF-1 | Acceso con credenciales y rol | T-003, T-004 |
| RF-2 | Gestión de usuarios | T-005 |
| RF-3 | Gestión de clientes | T-006 |
| RF-4 | Gestión de productos (2 bodegas, costo solo admin) | T-008, T-009 |
| RF-5 | Entradas por compra con historial de costos | T-010 |
| RF-6 | Consulta de existencias | T-009 |
| RF-7 | Ventas con descuento automático de inventario | T-011, T-013 |
| RF-8 | Descuentos y autorización | T-011, T-012 |
| RF-9 | Facturación correlativa, sin anulación | T-014, T-015 |
| RF-10 | Alertas de bajo inventario | T-017 |
| RF-11 | Reportes y estadísticas | T-018, T-019 |
| RF-12 | Gestión de proveedores | T-007 |
| RNF-1/2/8 | Usabilidad, móvil primero, navegadores | todos los tickets de UI + T-021 |
| RNF-3 | < 2 s, paginación | convención en 04 + T-021 |
| RNF-4/5 | Seguridad, confidencialidad de costos | T-003 + cada módulo |
| RNF-6 | Integridad transaccional | T-010, T-011, T-012, T-014 |
| RNF-9 | Mantenibilidad, documentación de API | T-020 |

## Registro de decisiones

Decisiones tomadas con el equipo (03/12/2026) sobre lo que la monografía deja abierto:

| # | Tema | Decisión |
|---|------|----------|
| D-01 | Código existente | **Adaptar** al diseño de la monografía: se reutiliza lo que sirve (auth, usuarios, clientes, proveedores, productos, marcas, UI) y se elimina lo que sobra (órdenes de compra, pedidos/despacho, anulación de facturas, categorías). |
| D-02 | Datos de producción | La base de Railway **se puede reiniciar**: no hay datos reales. Se rehace el historial de migraciones con una sola migración inicial. |
| D-03 | Marca / categoría | **Se mantiene `Brand`** como entidad (normaliza "marca"). **Se elimina `Category`.** |
| D-04 | IVA | **15 % sobre el precio**: el precio del producto no incluye IVA; la factura suma el 15 %. |
| D-05 | Autorización de descuentos | **Cola de pendientes**: la venta queda en `PENDING_AUTHORIZATION`; el Administrador aprueba o rechaza desde su sesión; si rechaza, vuelve a `IN_PROGRESS` para que el vendedor corrija. |
| D-06 | Mayoreo | Una línea con **3 o más unidades** solo requiere autorización **si lleva descuento** (cualquier monto). Sin descuento se confirma directo. |
| D-07 | Reporte de ROI | **Por entrada, FIFO**: costo invertido de cada entrada vs. ingresos de las unidades vendidas atribuidas por FIFO, y días hasta recuperar el costo. |
| D-08 | Alertas | **Solo dentro del sistema**: pantalla de alertas y contador en el encabezado. Se calculan al consultar; no se guardan. |
| D-09 | Login | Con **nombre de usuario** (`username`). El correo pasa a ser opcional. |
| D-10 | Numeración de facturas | **Desde 1**, sin configuración, mostrada con 6 dígitos (`000001`). |
| D-11 | Ejecución de agentes | **Secuencial por defecto**; en paralelo solo los tickets que no se pisan (ver `specs/README.md`). |
| D-12 | Commits | **Commit y push a `main` por ticket** después de verificar. Railway despliega cada avance. |
| D-13 | Filtro de bodega en existencias | **Acota el filtro de estado**: «Sin existencias» + «Bodega 2» muestra los productos en 0 en Bodega 2. Sin estado elegido, el selector de bodega queda deshabilitado; cada fila muestra siempre las dos bodegas. |
| D-14 | Dónde se define el umbral de alerta | **En Alertas**: botón «Definir umbral» en el encabezado de `/alertas` (buscador de productos) además de la acción en cada alerta. Solo ADMIN. |
| D-15 | Mayoreo: unidades por producto | El umbral de 3 unidades de BR-SAL-03 **suma las unidades del mismo producto en todas las líneas** de la venta (p. ej. 2 en Bodega 1 + 1 en Bodega 2 = 3). El límite de C$100 por unidad se sigue revisando por línea. |
| D-16 | Zona horaria de los filtros de fecha | Las fechas «desde/hasta» (`YYYY-MM-DD`) se interpretan en **hora de Nicaragua (UTC−06:00)**: un día va de 00:00 a 23:59:59.999 hora local. Aplica a ventas, entradas, movimientos, facturas y reportes, con un único helper compartido en la API. |
| D-17 | ROI filtrado por producto | Con `productId`, el reporte de ROI toma **solo las líneas de ese producto** en cada entrada (invertido y recuperado de ese producto), no la entrada completa. |
| D-18 | Dirección de envío en la venta | Casilla **«Venta con envío»**, apagada por defecto; al marcarla aparece la dirección precargada con la del cliente (BR-SAL-09). Sin envío, `shippingAddress` queda `null`. |
| D-19 | Datos de la empresa en la factura | **Placeholder por ahora** («Managua, Nicaragua», «0000-0000») en `COMPANY_INFO` de `apps/client/src/modules/invoices/utils/invoice-format.ts`, hasta tener los datos reales. |

Supuestos propios (no preguntados, de bajo riesgo; se pueden cambiar):

| # | Supuesto |
|---|----------|
| S-01 | El descuento de "hasta C$100 por artículo" es **por unidad** (`unitDiscount`). |
| S-02 | El costo del producto (`Product.cost`) es un **costo de referencia**: se fija al registrarlo y se actualiza al costo unitario de la última entrada. El historial real vive en las líneas de entrada. |
| S-03 | Hay **dos bodegas fijas** creadas por el seed (sin CRUD de bodegas). |
| S-04 | Una venta registrada por un Administrador **no pasa por la cola**: queda autorizada por él mismo. |
| S-05 | El vendedor ve **sus propias ventas**; el Administrador ve todas. |
| S-06 | El precio de venta lo cambia solo el Administrador (política de precios). El Encargado de inventario fija costo y precio iniciales al registrar el producto, pero después no los ve ni los edita. |
| S-07 | La bitácora de movimientos de inventario (kardex) se conserva como auditoría de entradas y salidas, sin ajustes manuales. |
| S-08 | IDs `cuid()` (no `int` como en el diagrama de clases): es un detalle de implementación. |
