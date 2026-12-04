/** Stable permission keys (English); matrix in specs/spec/02-roles-permissions.md. Mirrored in apps/client/src/lib/permission-keys.ts. */
export const PERMISSION_KEYS = {
	USERS_READ: "users:read",
	USERS_CREATE: "users:create",
	USERS_UPDATE: "users:update",
	USERS_DEACTIVATE: "users:deactivate",
	USERS_REACTIVATE: "users:reactivate",
	USERS_RESET_PASSWORD: "users:reset-password",
	// TODO(T-005): remove together with the user hard-delete endpoint (not in the matrix).
	USERS_DELETE: "users:delete",
	CUSTOMERS_READ: "customers:read",
	CUSTOMERS_CREATE: "customers:create",
	CUSTOMERS_UPDATE: "customers:update",
	CUSTOMERS_DEACTIVATE: "customers:deactivate",
	CUSTOMERS_REACTIVATE: "customers:reactivate",
	SUPPLIERS_READ: "suppliers:read",
	SUPPLIERS_CREATE: "suppliers:create",
	SUPPLIERS_UPDATE: "suppliers:update",
	SUPPLIERS_DEACTIVATE: "suppliers:deactivate",
	SUPPLIERS_REACTIVATE: "suppliers:reactivate",
	BRANDS_READ: "brands:read",
	BRANDS_CREATE: "brands:create",
	BRANDS_UPDATE: "brands:update",
	BRANDS_DEACTIVATE: "brands:deactivate",
	BRANDS_REACTIVATE: "brands:reactivate",
	PRODUCTS_READ: "products:read",
	PRODUCTS_CREATE: "products:create",
	PRODUCTS_UPDATE: "products:update",
	PRODUCTS_DEACTIVATE: "products:deactivate",
	PRODUCTS_REACTIVATE: "products:reactivate",
	PRODUCTS_UPLOAD: "products:upload",
	PRODUCTS_PRICING: "products:pricing",
	PRODUCTS_THRESHOLD: "products:threshold",
	PRODUCTS_VIEW_COST: "products:view-cost",
	STOCK_READ: "stock:read",
	INVENTORY_ENTRIES_READ: "inventory-entries:read",
	INVENTORY_ENTRIES_CREATE: "inventory-entries:create",
	INVENTORY_ENTRIES_COST_HISTORY: "inventory-entries:cost-history",
	INVENTORY_MOVEMENTS_READ: "inventory-movements:read",
	SALES_CREATE: "sales:create",
	SALES_READ_OWN: "sales:read-own",
	SALES_READ_ALL: "sales:read-all",
	SALES_AUTHORIZE: "sales:authorize",
	INVOICES_READ: "invoices:read",
	INVOICES_CREATE: "invoices:create",
	ALERTS_READ: "alerts:read",
	REPORTS_READ: "reports:read",
} as const;

export type PermissionKey =
	(typeof PERMISSION_KEYS)[keyof typeof PERMISSION_KEYS];

export const ALL_PERMISSION_VALUES: PermissionKey[] =
	Object.values(PERMISSION_KEYS);
