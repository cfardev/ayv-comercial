# 03 — Reglas de negocio

Cada regla tiene un ID para que los tickets y los tests la citen (`BR-…`). Los mensajes que ve el usuario van en español; el código, en inglés.

## Inventario (política 7.4, RF-4, RF-5, RF-6)

| ID | Regla |
|----|-------|
| BR-INV-01 | Las existencias (`Stock.quantity`) **solo** cambian por una entrada de mercancía (+) o por la confirmación de una venta (−). No existe ningún endpoint de ajuste manual. |
| BR-INV-02 | Cada cambio de existencias escribe un `InventoryMovement` (`previousQuantity`, `newQuantity`, referencia) **en la misma transacción**. |
| BR-INV-03 | `Stock.quantity` nunca queda negativa. El descuento usa una actualización condicional (`quantity >= n`) o un bloqueo de fila dentro de la transacción; si no alcanza, se aborta todo. |
| BR-INV-04 | Al registrar una entrada, `Product.cost` se actualiza al `unitCost` de la línea (costo de referencia, S-02). El historial queda en `InventoryEntryItem`; no se usa costo promedio ponderado. |
| BR-INV-05 | Una entrada exige un proveedor activo, una bodega y al menos una línea con producto activo, `quantity ≥ 1` y `unitCost ≥ 0`. Si no existe el `Stock` del par producto–bodega, se crea. |
| BR-INV-06 | Producto nuevo: nace sin existencias (crea `Stock` en 0 para cada bodega o se crea en la primera entrada; la consulta muestra 0 en ambos casos). El código de barras es único. |

## Ventas y descuentos (política 7.4, RF-7, RF-8, D-05, D-06, S-01, S-04)

| ID | Regla |
|----|-------|
| BR-SAL-01 | `unitPrice` = `Product.price` vigente al registrar. El vendedor **no** cambia el precio; solo aplica `unitDiscount`. |
| BR-SAL-02 | `0 ≤ unitDiscount ≤ unitPrice`. Límite del vendedor sin autorización: **C$100 por unidad**. |
| BR-SAL-03 | Una venta **requiere autorización** si alguna línea cumple: `unitDiscount > 100`, **o** `unitDiscount > 0` y el producto suma `≥ 3` unidades entre todas sus líneas de la venta (D-15). |
| BR-SAL-04 | Totales (2 decimales, redondeo half-up): `line.subtotal = qty × (unitPrice − unitDiscount)`; `sale.subtotal = Σ qty × unitPrice`; `sale.discountTotal = Σ qty × unitDiscount`; `sale.total = subtotal − discountTotal` (sin IVA). La UI muestra además el IVA estimado (`total × 0.15`) y el total a pagar. |
| BR-SAL-05 | Al registrar: cliente activo, productos activos, cada línea con bodega y `quantity ≥ 1`, y existencias suficientes en esa bodega (se valida al registrar y otra vez al confirmar). |
| BR-SAL-06 | Transiciones: registrar → `CONFIRMED` si no requiere autorización (o si quien registra es `ADMIN`, S-04, que queda como `authorizedBy`); si requiere → `PENDING_AUTHORIZATION`. Aprobar → `CONFIRMED`. Rechazar (motivo obligatorio) → `IN_PROGRESS`. Reenviar desde `IN_PROGRESS` → se vuelve a evaluar BR-SAL-03. Facturar → `INVOICED`. No hay otras transiciones. |
| BR-SAL-07 | El inventario se descuenta **exactamente al pasar a `CONFIRMED`**, en la misma transacción que el cambio de estado (RNF-6). Una venta pendiente no reserva existencias. Si al aprobar ya no hay existencias, la aprobación falla (409) y la venta sigue pendiente; el Administrador puede rechazarla. |
| BR-SAL-08 | Las ventas **no se anulan ni se borran**. Solo se editan en `IN_PROGRESS`, y solo las edita su vendedor o un `ADMIN`. |
| BR-SAL-09 | `shippingAddress` es opcional; si la venta es con envío, por defecto es la dirección del cliente. |
| BR-SAL-10 | `SELLER` ve solo sus ventas; `ADMIN` ve todas (S-05). Filtros: cliente, vendedor, rango de fechas, estado. |

## Facturación (política 7.4, RF-9, D-04, D-10)

| ID | Regla |
|----|-------|
| BR-FAC-01 | Solo se factura una venta `CONFIRMED`; una factura por venta. La venta pasa a `INVOICED` en la misma transacción. |
| BR-FAC-02 | `number` sale de `DocumentSequence('INVOICE')`: `UPDATE … SET last_value = last_value + 1 RETURNING last_value` **dentro** de la transacción de la factura. Empieza en 1. Si la transacción falla, no se consume número (no quedan huecos). Se muestra con 6 dígitos (`000001`). |
| BR-FAC-03 | Cliente `COMPANY` sin RUC → error "Datos del cliente incompletos: falta el RUC" y no se emite. |
| BR-FAC-04 | `subtotal = sale.total`; `taxRate = 0.15`; `tax = round(subtotal × 0.15, 2)`; `total = subtotal + tax`. |
| BR-FAC-05 | Los datos del cliente se **congelan** en la factura al emitirla. La garantía de cada línea sale de `SaleItem.warrantyMonths`. |
| BR-FAC-06 | Las facturas no se anulan ni se editan. Se pueden reimprimir siempre. Búsqueda por número, cliente o fecha. |
| BR-FAC-07 | La factura muestra: número, fecha, datos del cliente (natural: nombre, cédula si tiene, teléfono; empresa: razón social, RUC, teléfono), líneas (producto, código, cantidad, precio, descuento, subtotal, garantía), subtotal, IVA, total y vendedor. |

## Alertas (RF-10, D-08)

| ID | Regla |
|----|-------|
| BR-ALR-01 | Hay alerta para un par producto–bodega cuando el producto está activo, `lowStockThreshold > 0` y `Stock.quantity ≤ lowStockThreshold`. Se calcula al consultar. |
| BR-ALR-02 | El umbral lo define solo `ADMIN` (`products:threshold`). Ven las alertas `ADMIN` e `INVENTORY`, en una pantalla y con un contador en el encabezado. |

## Reportes (RF-11, D-07)

Solo `ADMIN`. Periodo obligatorio (`from`, `to`, inclusivo en días completos). Cuentan las ventas `CONFIRMED` + `INVOICED`, fechadas por `confirmedAt`.

| ID | Regla |
|----|-------|
| BR-RPT-01 | **Productos que más y menos se mueven**: unidades vendidas por producto en el periodo, ordenadas. "Menos" incluye productos activos con 0 ventas. |
| BR-RPT-02 | **Ventas por vendedor**: número de ventas, `subtotal`, `discountTotal` y `total` (sin IVA) por vendedor en el periodo. |
| BR-RPT-03 | **Retorno de inversión por entrada (FIFO)**: por producto, las unidades vendidas consumen las líneas de entrada en orden de `entryDate` (sin distinguir bodega). Ingreso atribuido a cada línea = unidades consumidas × (`unitPrice − unitDiscount`) de la línea de venta que las consumió. Por entrada: `invertido = Σ quantity × unitCost`; `recuperado = Σ ingreso atribuido`; si `recuperado ≥ invertido`, `días = fecha de la venta que cruzó el umbral − entryDate`; si no, se reporta "No recuperado" con el % recuperado. El periodo filtra por `entryDate`. |
| BR-RPT-04 | Todo reporte se puede exportar a PDF y Excel e imprimir (reutilizar `jspdf`, `jspdf-autotable` y `xlsx`, ya instalados). Sin datos en el periodo → "Sin datos en el periodo seleccionado". |
