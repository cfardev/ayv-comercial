import { type ComponentType, lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { ProtectedRoute } from "@/components/protected-route";
import { Toaster } from "@/components/ui/sonner";
import { DashboardLayout } from "@/layouts/dashboard-layout";
import { DashboardHomePage } from "@/pages/dashboard-home-page";

// Each screen is its own chunk, so the first load only pays for the shell and home.
function page<K extends string>(
	load: () => Promise<Record<K, ComponentType>>,
	name: K,
) {
	return lazy(() => load().then((m) => ({ default: m[name] })));
}

const AlertsPage = page(() => import("@/pages/alerts-page.js"), "AlertsPage");
const ClienteCreatePage = page(
	() => import("@/pages/cliente-create-page.js"),
	"ClienteCreatePage",
);
const ClienteEditPage = page(
	() => import("@/pages/cliente-edit-page.js"),
	"ClienteEditPage",
);
const ClientesPage = page(
	() => import("@/pages/clientes-page.js"),
	"ClientesPage",
);
const InventoryEntriesPage = page(
	() => import("@/pages/inventory-entries-page"),
	"InventoryEntriesPage",
);
const InventoryEntryCreatePage = page(
	() => import("@/pages/inventory-entry-create-page.js"),
	"InventoryEntryCreatePage",
);
const InventoryMovementsPage = page(
	() => import("@/pages/inventory-movements-page.js"),
	"InventoryMovementsPage",
);
const InvoicePrintPage = page(
	() => import("@/pages/invoice-print-page.js"),
	"InvoicePrintPage",
);
const InvoicesPage = page(
	() => import("@/pages/invoices-page.js"),
	"InvoicesPage",
);
const LoginPage = page(() => import("@/pages/login-page"), "LoginPage");
const MarcasPage = page(() => import("@/pages/marcas-page.js"), "MarcasPage");
const ProductoCreatePage = page(
	() => import("@/pages/producto-create-page.js"),
	"ProductoCreatePage",
);
const ProductoEditPage = page(
	() => import("@/pages/producto-edit-page.js"),
	"ProductoEditPage",
);
const ProductosPage = page(
	() => import("@/pages/productos-page.js"),
	"ProductosPage",
);
const ProveedorCreatePage = page(
	() => import("@/pages/proveedor-create-page.js"),
	"ProveedorCreatePage",
);
const ProveedorEditPage = page(
	() => import("@/pages/proveedor-edit-page.js"),
	"ProveedorEditPage",
);
const ProveedoresPage = page(
	() => import("@/pages/proveedores-page.js"),
	"ProveedoresPage",
);
const ReportsPage = page(
	() => import("@/pages/reports-page.js"),
	"ReportsPage",
);
const SalesAuthorizationsPage = page(
	() => import("@/pages/sales-authorizations-page.js"),
	"SalesAuthorizationsPage",
);
const SalesCreatePage = page(
	() => import("@/pages/sales-create-page.js"),
	"SalesCreatePage",
);
const SalesDetailPage = page(
	() => import("@/pages/sales-detail-page.js"),
	"SalesDetailPage",
);
const SalesPage = page(() => import("@/pages/sales-page.js"), "SalesPage");
const StockPage = page(() => import("@/pages/stock-page"), "StockPage");
const UsersPage = page(() => import("@/pages/usuarios-page.js"), "UsersPage");

function DashboardRoutes() {
	return (
		<DashboardLayout>
			<Suspense fallback={null}>
				<Routes>
					<Route index element={<DashboardHomePage />} />
					<Route
						path="inventario/entradas"
						element={<InventoryEntriesPage />}
					/>
					<Route
						path="inventario/entradas/nueva"
						element={<InventoryEntryCreatePage />}
					/>
					<Route
						path="inventario/entradas/:id"
						element={<InventoryEntriesPage />}
					/>
					<Route path="inventario/existencias" element={<StockPage />} />
					<Route
						path="inventario/movimientos"
						element={<InventoryMovementsPage />}
					/>
					<Route path="productos/nuevo" element={<ProductoCreatePage />} />
					<Route path="productos/:id/editar" element={<ProductoEditPage />} />
					<Route path="productos" element={<ProductosPage />} />
					<Route path="clientes/nuevo" element={<ClienteCreatePage />} />
					<Route path="clientes/:id/editar" element={<ClienteEditPage />} />
					<Route path="clientes" element={<ClientesPage />} />
					<Route path="marcas" element={<MarcasPage />} />
					<Route path="proveedores/nuevo" element={<ProveedorCreatePage />} />
					<Route
						path="proveedores/:id/editar"
						element={<ProveedorEditPage />}
					/>
					<Route path="proveedores" element={<ProveedoresPage />} />
					<Route path="usuarios" element={<UsersPage />} />
					<Route
						path="ventas/autorizaciones"
						element={<SalesAuthorizationsPage />}
					/>
					<Route path="alertas" element={<AlertsPage />} />
					<Route path="reportes" element={<ReportsPage />} />
					<Route path="ventas" element={<SalesPage />} />
					<Route path="ventas/nueva" element={<SalesCreatePage />} />
					<Route path="ventas/:id" element={<SalesDetailPage />} />
					<Route path="facturacion" element={<InvoicesPage />} />
					<Route path="*" element={<Navigate to="/" replace />} />
				</Routes>
			</Suspense>
		</DashboardLayout>
	);
}

export default function App() {
	return (
		<>
			<Suspense fallback={null}>
				<Routes>
					<Route path="/login" element={<LoginPage />} />
					{/* Print view: outside the dashboard layout, so it prints without the menu. */}
					<Route
						path="/facturacion/:id"
						element={
							<ProtectedRoute>
								<InvoicePrintPage />
							</ProtectedRoute>
						}
					/>
					{/* Route permissions come from the menu config (layouts/nav-items.ts). */}
					<Route
						path="/*"
						element={
							<ProtectedRoute>
								<DashboardRoutes />
							</ProtectedRoute>
						}
					/>
				</Routes>
			</Suspense>
			<Toaster />
		</>
	);
}
