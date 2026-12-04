import { describe, expect, it } from "vitest";
import { PERMISSION_KEYS } from "@/lib/permission-keys";
import { findNavItem, getVisibleNavItems } from "./nav-items";

const CUSTOMERS = [
	"customers:read",
	"customers:create",
	"customers:update",
	"customers:deactivate",
	"customers:reactivate",
];

/** Permissions the API sends at login, per specs/spec/02-roles-permissions.md. */
const ROLE_PERMISSIONS: Record<string, string[]> = {
	ADMIN: Object.values(PERMISSION_KEYS),
	SELLER: [
		...CUSTOMERS,
		"products:read",
		"stock:read",
		"sales:create",
		"sales:read-own",
	],
	INVENTORY: [
		"suppliers:read",
		"suppliers:create",
		"suppliers:update",
		"suppliers:deactivate",
		"suppliers:reactivate",
		"brands:read",
		"brands:create",
		"brands:update",
		"brands:deactivate",
		"brands:reactivate",
		"products:read",
		"products:create",
		"products:update",
		"products:deactivate",
		"products:reactivate",
		"products:upload",
		"stock:read",
		"inventory-entries:read",
		"inventory-entries:create",
		"inventory-movements:read",
		"alerts:read",
	],
	BILLING: [...CUSTOMERS, "products:read", "invoices:read", "invoices:create"],
};

/** Columns of the "Menú por rol" table in specs/spec/05-ui.md. */
const MENU_BY_ROLE: Record<string, string[]> = {
	ADMIN: [
		"/",
		"/ventas",
		"/ventas/nueva",
		"/ventas/autorizaciones",
		"/facturacion",
		"/clientes",
		"/inventario/existencias",
		"/productos",
		"/inventario/entradas",
		"/inventario/movimientos",
		"/alertas",
		"/proveedores",
		"/marcas",
		"/reportes",
		"/usuarios",
	],
	SELLER: [
		"/",
		"/ventas",
		"/ventas/nueva",
		"/clientes",
		"/inventario/existencias",
	],
	INVENTORY: [
		"/",
		"/inventario/existencias",
		"/productos",
		"/inventario/entradas",
		"/inventario/movimientos",
		"/alertas",
		"/proveedores",
		"/marcas",
	],
	BILLING: ["/", "/facturacion", "/clientes"],
};

describe("menu by role (05-ui.md)", () => {
	it.each(Object.keys(MENU_BY_ROLE))("%s sees only its column", (role) => {
		const granted = ROLE_PERMISSIONS[role];
		const urls = getVisibleNavItems((permission) =>
			granted.includes(permission),
		).map((item) => item.url);
		expect(urls).toEqual(MENU_BY_ROLE[role]);
	});
});

describe("findNavItem", () => {
	it("matches the most specific section for nested paths", () => {
		expect(findNavItem("/ventas/nueva")?.title).toBe("Nueva venta");
		expect(findNavItem("/ventas/123")?.title).toBe("Ventas");
		expect(findNavItem("/productos/abc/editar")?.title).toBe("Productos");
	});

	it("lets the home item own only the root path", () => {
		expect(findNavItem("/")?.title).toBe("Inicio");
		expect(findNavItem("/desconocida")).toBeUndefined();
		expect(findNavItem("/ventasx")).toBeUndefined();
	});
});
