import { Navigate, Route, Routes } from "react-router-dom";
import { ProtectedRoute } from "@/components/protected-route";
import { Toaster } from "@/components/ui/sonner";
import { DashboardLayout } from "@/layouts/dashboard-layout";
import { AlertsPage } from "@/pages/alerts-page.js";
import { ClienteCreatePage } from "@/pages/cliente-create-page.js";
import { ClienteEditPage } from "@/pages/cliente-edit-page.js";
import { ClientesPage } from "@/pages/clientes-page.js";
import { DashboardHomePage } from "@/pages/dashboard-home-page";
import { InventoryEntriesPage } from "@/pages/inventory-entries-page";
import { InventoryEntryCreatePage } from "@/pages/inventory-entry-create-page.js";
import { InventoryMovementsPage } from "@/pages/inventory-movements-page.js";
import { InvoicePrintPage } from "@/pages/invoice-print-page.js";
import { InvoicesPage } from "@/pages/invoices-page.js";
import { LoginPage } from "@/pages/login-page";
import { MarcasPage } from "@/pages/marcas-page.js";
import { ProductoCreatePage } from "@/pages/producto-create-page.js";
import { ProductoEditPage } from "@/pages/producto-edit-page.js";
import { ProductosPage } from "@/pages/productos-page.js";
import { ProveedorCreatePage } from "@/pages/proveedor-create-page.js";
import { ProveedorEditPage } from "@/pages/proveedor-edit-page.js";
import { ProveedoresPage } from "@/pages/proveedores-page.js";
import { ReportsPage } from "@/pages/reports-page.js";
import { SalesAuthorizationsPage } from "@/pages/sales-authorizations-page.js";
import { SalesCreatePage } from "@/pages/sales-create-page.js";
import { SalesDetailPage } from "@/pages/sales-detail-page.js";
import { SalesPage } from "@/pages/sales-page.js";
import { StockPage } from "@/pages/stock-page";
import { UsersPage } from "@/pages/usuarios-page.js";

function DashboardRoutes() {
	return (
		<DashboardLayout>
			<Routes>
				<Route index element={<DashboardHomePage />} />
				<Route path="inventario/entradas" element={<InventoryEntriesPage />} />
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
				<Route path="proveedores/:id/editar" element={<ProveedorEditPage />} />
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
		</DashboardLayout>
	);
}

export default function App() {
	return (
		<>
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
			<Toaster />
		</>
	);
}
