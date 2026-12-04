# 01 — Modelo de dominio (schema objetivo)

Traduce el modelo de contenido (monografía 9.3, figuras 26–28) a Prisma, siguiendo las convenciones de `AGENTS.md`: modelos y campos en `camelCase`, `@map` por campo, `@@map` en `lower_snake_case` en cada modelo.

## Qué cambia respecto al schema actual

| Acción | Elemento |
|--------|----------|
| Eliminar | `Category`, `PurchaseOrder`, `PurchaseOrderItem`, `Order`, `DispatchOrder`, `Inventory`, enums `OrderStatus`, `InvoiceStatus`, `PurchaseOrderStatus`, `PersonType` |
| Agregar | `Warehouse` (Bodega), `Stock` (Existencia), `DocumentSequence`, enums `SaleStatus`, `CustomerType` |
| Cambiar | `User` (username, 4 roles), `Product` (código de barras, características, garantía, umbral; sin categoría ni proveedor), `Supplier`, `Customer`, `InventoryEntry`/`InventoryEntryItem` (proveedor + bodega + costo), `InventoryMovement` (bodega, sin ajustes), `Sale`/`SaleItem` (estados, descuentos, bodega), `Invoice` (número entero, IVA, datos del cliente congelados) |
| Conservar | `LoginAttempt`, `UserAuditLog`, `Brand`, `ProductImage`, `PriceHistory` |

## Schema objetivo

Es la referencia de T-002. Los nombres son normativos; índices y detalles menores los puede ajustar el ticket.

```prisma
enum UserRole {
  ADMIN       // ACT-01 Administrador (propietarios)
  SELLER      // ACT-02 Vendedor
  INVENTORY   // ACT-03 Encargado de inventario
  BILLING     // ACT-04 Facturador
}

enum UserStatus {
  ACTIVE
  INACTIVE
}

enum CustomerType {
  INDIVIDUAL  // persona natural
  COMPANY     // empresa (RUC)
}

enum MovementType {
  ENTRY  // entrada por compra
  EXIT   // salida por venta
}

enum SaleStatus {
  IN_PROGRESS            // En registro (solo existe tras un rechazo)
  PENDING_AUTHORIZATION  // Pendiente de autorización
  CONFIRMED              // Confirmada: inventario descontado
  INVOICED               // Facturada: estado final
}

model User {
  id             String     @id @default(cuid()) @map("id")
  fullName       String     @map("full_name")
  username       String     @unique @map("username")
  email          String?    @unique @map("email")
  password       String     @map("password")          // bcrypt
  role           UserRole   @map("role")
  status         UserStatus @default(ACTIVE) @map("status")
  failedAttempts Int        @default(0) @map("failed_attempts")
  lockoutUntil   DateTime?  @map("lockout_until")
  createdAt      DateTime   @default(now()) @map("created_at")
  updatedAt      DateTime   @updatedAt @map("updated_at")
  // relations: sales (seller), authorizedSales, invoicesIssued, inventoryEntries,
  // inventoryMovements, priceChanges, auditLogs, performedActions
  @@map("users")
}

model Brand {            // sin cambios
  @@map("brands")
}

model Supplier {
  id          String   @id @default(cuid()) @map("id")
  name        String   @unique @map("name")         // nombre o razón social
  ruc         String   @unique @map("ruc")
  phone       String?  @map("phone")
  address     String?  @map("address")
  contactName String?  @map("contact_name")
  email       String?  @map("email")
  status      Boolean  @default(true) @map("status")
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")
  inventoryEntries InventoryEntry[]
  @@map("suppliers")
}

model Product {
  id                String   @id @default(cuid()) @map("id")
  barcode           String   @unique @map("barcode")         // código de barras (garantía)
  name              String   @map("name")
  brandId           String   @map("brand_id")
  features          String?  @map("features")                // características
  cost              Decimal  @db.Decimal(12, 2) @map("cost")  // referencia; solo ADMIN lo ve
  price             Decimal  @db.Decimal(12, 2) @map("price") // sin IVA
  warrantyMonths    Int      @default(0) @map("warranty_months")
  lowStockThreshold Int      @default(0) @map("low_stock_threshold") // 0 = sin alerta
  status            Boolean  @default(true) @map("status")
  createdAt         DateTime @default(now()) @map("created_at")
  updatedAt         DateTime @updatedAt @map("updated_at")
  brand    Brand @relation(fields: [brandId], references: [id])
  // relations: images, stocks, entryItems, saleItems, movements, priceHistory
  @@map("products")
}

model Warehouse {
  id       String  @id @default(cuid()) @map("id")
  name     String  @unique @map("name")
  location String? @map("location")
  // relations: stocks, entries, saleItems, movements
  @@map("warehouses")
}

model Stock {            // Existencia: cantidad de un producto en una bodega
  id          String   @id @default(cuid()) @map("id")
  productId   String   @map("product_id")
  warehouseId String   @map("warehouse_id")
  quantity    Int      @default(0) @map("quantity")   // nunca < 0
  updatedAt   DateTime @updatedAt @map("updated_at")
  @@unique([productId, warehouseId])
  @@map("stocks")
}

model InventoryEntry {   // EntradaMercancia
  id          String   @id @default(cuid()) @map("id")
  supplierId  String   @map("supplier_id")
  warehouseId String   @map("warehouse_id")
  entryDate   DateTime @default(now()) @map("entry_date")
  notes       String?  @map("notes")
  createdById String   @map("created_by_id")
  createdAt   DateTime @default(now()) @map("created_at")
  items InventoryEntryItem[]
  @@map("inventory_entries")
}

model InventoryEntryItem { // DetalleEntrada: guarda el historial de costos
  id        String  @id @default(cuid()) @map("id")
  entryId   String  @map("entry_id")
  productId String  @map("product_id")
  quantity  Int     @map("quantity")
  unitCost  Decimal @db.Decimal(12, 2) @map("unit_cost")
  @@map("inventory_entry_items")
}

model InventoryMovement { // kardex de auditoría (S-07)
  id               String       @id @default(cuid()) @map("id")
  productId        String       @map("product_id")
  warehouseId      String       @map("warehouse_id")
  type             MovementType @map("type")
  quantity         Int          @map("quantity")
  previousQuantity Int          @map("previous_quantity")
  newQuantity      Int          @map("new_quantity")
  referenceType    String       @map("reference_type")  // "INVENTORY_ENTRY" | "SALE"
  referenceId      String       @map("reference_id")
  userId           String       @map("user_id")
  createdAt        DateTime     @default(now()) @map("created_at")
  @@map("inventory_movements")
}

model Customer {
  id        String       @id @default(cuid()) @map("id")
  type      CustomerType @map("type")
  name      String       @map("name")      // nombre o razón social
  idCard    String?      @unique @map("id_card") // cédula (opcional, solo INDIVIDUAL)
  ruc       String?      @unique @map("ruc")     // obligatorio si COMPANY
  phone     String       @map("phone")
  address   String?      @map("address")   // necesaria para ventas con envío
  isActive  Boolean      @default(true) @map("is_active")
  createdAt DateTime     @default(now()) @map("created_at")
  updatedAt DateTime     @updatedAt @map("updated_at")
  sales Sale[]
  @@map("customers")
}

model Sale {
  id               String     @id @default(cuid()) @map("id")
  customerId       String     @map("customer_id")
  sellerId         String     @map("seller_id")
  status           SaleStatus @map("status")
  subtotal         Decimal    @db.Decimal(12, 2) @map("subtotal")        // Σ qty × unitPrice
  discountTotal    Decimal    @db.Decimal(12, 2) @map("discount_total")  // Σ qty × unitDiscount
  total            Decimal    @db.Decimal(12, 2) @map("total")           // subtotal − discountTotal (sin IVA)
  shippingAddress  String?    @map("shipping_address")
  authorizedById   String?    @map("authorized_by_id")
  authorizedAt     DateTime?  @map("authorized_at")
  rejectionReason  String?    @map("rejection_reason")
  confirmedAt      DateTime?  @map("confirmed_at")
  createdAt        DateTime   @default(now()) @map("created_at")
  updatedAt        DateTime   @updatedAt @map("updated_at")
  items   SaleItem[]
  invoice Invoice?
  @@map("sales")
}

model SaleItem {         // DetalleVenta
  id             String  @id @default(cuid()) @map("id")
  saleId         String  @map("sale_id")
  productId      String  @map("product_id")
  warehouseId    String  @map("warehouse_id")
  quantity       Int     @map("quantity")
  unitPrice      Decimal @db.Decimal(12, 2) @map("unit_price")     // precio del producto al vender
  unitDiscount   Decimal @default(0) @db.Decimal(12, 2) @map("unit_discount")
  subtotal       Decimal @db.Decimal(12, 2) @map("subtotal")       // qty × (unitPrice − unitDiscount)
  warrantyMonths Int     @map("warranty_months")                   // copia del producto
  @@map("sale_items")
}

model Invoice {
  id              String       @id @default(cuid()) @map("id")
  number          Int          @unique @map("number")      // correlativo desde 1
  saleId          String       @unique @map("sale_id")
  issuedById      String       @map("issued_by_id")
  issuedAt        DateTime     @default(now()) @map("issued_at")
  customerType    CustomerType @map("customer_type")       // datos del cliente congelados
  customerName    String       @map("customer_name")
  customerIdCard  String?      @map("customer_id_card")
  customerRuc     String?      @map("customer_ruc")
  customerPhone   String       @map("customer_phone")
  customerAddress String?      @map("customer_address")
  subtotal        Decimal      @db.Decimal(12, 2) @map("subtotal")       // = sale.total (ya con descuentos)
  taxRate         Decimal      @db.Decimal(5, 4) @map("tax_rate")       // 0.1500
  tax             Decimal      @db.Decimal(12, 2) @map("tax")           // IVA
  total           Decimal      @db.Decimal(12, 2) @map("total")         // subtotal + tax
  @@map("invoices")
}

model DocumentSequence { // contador sin huecos para facturas
  key       String @id @map("key")          // "INVOICE"
  lastValue Int    @default(0) @map("last_value")
  @@map("document_sequences")
}
```

`LoginAttempt`, `UserAuditLog`, `ProductImage` y `PriceHistory` se conservan como están (solo se ajustan las relaciones).

## Diagramas de estado

**Entidades activables** (usuario, cliente, producto, proveedor, marca): `activo ⇄ inactivo`. Nunca se borran. Los listados filtran **Activos** por defecto (`AGENTS.md`).

**Existencias por bodega** (figura 24): `Sin existencias → Disponible ⇄ Stock bajo → Sin existencias`, según entradas, ventas y `lowStockThreshold`. No se guarda el estado: se deriva de `quantity` y del umbral.

**Venta** (figura 25), ver reglas en `03-business-rules.md`:

```
            registrar ─┬─(sin autorización)──────────────► CONFIRMED ──facturar──► INVOICED
                       └─(requiere autorización)─► PENDING_AUTHORIZATION
PENDING_AUTHORIZATION ──aprobar──► CONFIRMED
PENDING_AUTHORIZATION ──rechazar─► IN_PROGRESS ──reenviar──► (vuelve a evaluarse)
```
