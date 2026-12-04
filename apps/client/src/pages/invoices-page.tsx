import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/lib/auth-context";
import { PERMISSION_KEYS } from "@/lib/permission-keys";
import { IssuedInvoicesTab } from "@/modules/invoices/components/issued-invoices-tab.js";
import { PendingInvoicesTab } from "@/modules/invoices/components/pending-invoices-tab.js";

/** `/facturacion`: sales waiting for their invoice and the invoices already issued (no edit or void, BR-FAC-06). */
export function InvoicesPage() {
	const { can } = useAuth();
	const canCreate = can(PERMISSION_KEYS.INVOICES_CREATE);

	return (
		<div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
			<div>
				<h1 className="text-2xl font-semibold tracking-tight">Facturación</h1>
				<p className="text-muted-foreground text-sm">
					Factura las ventas confirmadas y reimprime las facturas emitidas.
				</p>
			</div>

			<Tabs defaultValue={canCreate ? "pending" : "issued"}>
				<TabsList className="w-full sm:w-fit">
					{canCreate && (
						<TabsTrigger value="pending" className="cursor-pointer">
							Por facturar
						</TabsTrigger>
					)}
					<TabsTrigger value="issued" className="cursor-pointer">
						Emitidas
					</TabsTrigger>
				</TabsList>
				{canCreate && (
					<TabsContent value="pending">
						<PendingInvoicesTab />
					</TabsContent>
				)}
				<TabsContent value="issued">
					<IssuedInvoicesTab />
				</TabsContent>
			</Tabs>
		</div>
	);
}
