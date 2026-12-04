import {
	IconAlertTriangle,
	IconArrowsExchange,
	IconBox,
	IconChartBar,
	IconFileInvoice,
	IconHome,
	IconPackage,
	IconPackageImport,
	IconReceipt,
	IconShieldCheck,
	IconShoppingCartPlus,
	IconTag,
	IconTruckDelivery,
	IconUserCog,
	IconUsers,
} from "@tabler/icons-react";
import type { ComponentType } from "react";
import { PERMISSION_KEYS, type PermissionKey } from "@/lib/permission-keys";

export interface NavItem {
	title: string;
	url: string;
	group: string;
	icon: ComponentType<{ className?: string }>;
	/** Needed to see the item and to open any route under its url; none means every signed-in user. */
	permission?: PermissionKey;
}

const K = PERMISSION_KEYS;

/** Side menu by role: the table in specs/spec/05-ui.md, in its order. */
export const NAV_ITEMS: NavItem[] = [
	{ title: "Inicio", url: "/", group: "General", icon: IconHome },
	{
		title: "Ventas",
		url: "/ventas",
		group: "Comercial",
		icon: IconReceipt,
		permission: K.SALES_READ_OWN,
	},
	{
		title: "Nueva venta",
		url: "/ventas/nueva",
		group: "Comercial",
		icon: IconShoppingCartPlus,
		permission: K.SALES_CREATE,
	},
	{
		title: "Autorizaciones",
		url: "/ventas/autorizaciones",
		group: "Comercial",
		icon: IconShieldCheck,
		permission: K.SALES_AUTHORIZE,
	},
	{
		title: "Facturación",
		url: "/facturacion",
		group: "Comercial",
		icon: IconFileInvoice,
		permission: K.INVOICES_READ,
	},
	{
		title: "Clientes",
		url: "/clientes",
		group: "Comercial",
		icon: IconUsers,
		permission: K.CUSTOMERS_READ,
	},
	{
		title: "Existencias",
		url: "/inventario/existencias",
		group: "Inventario",
		icon: IconBox,
		permission: K.STOCK_READ,
	},
	{
		title: "Productos",
		url: "/productos",
		group: "Inventario",
		icon: IconPackage,
		// products:read is granted to every role (sales and invoicing search), so the
		// management screen goes by products:update (ADMIN, INVENTORY).
		permission: K.PRODUCTS_UPDATE,
	},
	{
		title: "Entradas",
		url: "/inventario/entradas",
		group: "Inventario",
		icon: IconPackageImport,
		permission: K.INVENTORY_ENTRIES_READ,
	},
	{
		title: "Movimientos",
		url: "/inventario/movimientos",
		group: "Inventario",
		icon: IconArrowsExchange,
		permission: K.INVENTORY_MOVEMENTS_READ,
	},
	{
		title: "Alertas",
		url: "/alertas",
		group: "Inventario",
		icon: IconAlertTriangle,
		permission: K.ALERTS_READ,
	},
	{
		title: "Proveedores",
		url: "/proveedores",
		group: "Catálogo",
		icon: IconTruckDelivery,
		permission: K.SUPPLIERS_READ,
	},
	{
		title: "Marcas",
		url: "/marcas",
		group: "Catálogo",
		icon: IconTag,
		permission: K.BRANDS_READ,
	},
	{
		title: "Reportes",
		url: "/reportes",
		group: "Administración",
		icon: IconChartBar,
		permission: K.REPORTS_READ,
	},
	{
		title: "Usuarios",
		url: "/usuarios",
		group: "Administración",
		icon: IconUserCog,
		permission: K.USERS_READ,
	},
];

/** Item that owns a path: the longest url equal to it or prefixing it ("/" owns only itself). */
export function findNavItem(pathname: string): NavItem | undefined {
	let match: NavItem | undefined;
	for (const item of NAV_ITEMS) {
		const owns =
			pathname === item.url ||
			(item.url !== "/" && pathname.startsWith(`${item.url}/`));
		if (owns && (!match || item.url.length > match.url.length)) {
			match = item;
		}
	}
	return match;
}

export function getVisibleNavItems(
	can: (permission: PermissionKey) => boolean,
): NavItem[] {
	return NAV_ITEMS.filter((item) => !item.permission || can(item.permission));
}
