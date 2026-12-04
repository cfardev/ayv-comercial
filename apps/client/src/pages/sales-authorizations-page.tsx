import { useEffect, useState } from "react";
import { toast } from "sonner";
import { DataTablePagination } from "@/components/data-table-pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { usePaginationState } from "@/hooks/use-pagination-state";
import { formatMoney } from "@/modules/products/utils/format-money.js";
import { PendingSaleCard } from "@/modules/sales/authorization/components/pending-sale-card.js";
import { RejectSaleDialog } from "@/modules/sales/authorization/components/reject-sale-dialog.js";
import {
	useAuthorizeSale,
	usePendingSales,
} from "@/modules/sales/authorization/hooks/use-sale-authorizations.js";
import type { PendingSale } from "@/modules/sales/authorization/types/api.js";
import { ConfirmDialog } from "@/modules/users/components/confirm-dialog.js";

export function SalesAuthorizationsPage() {
	const { page, setPage, pageSize, setPageSize } = usePaginationState(10);
	const { data, isLoading } = usePendingSales(page, pageSize);
	const sales = data?.data ?? [];
	const authorize = useAuthorizeSale();
	const [rejecting, setRejecting] = useState<PendingSale | null>(null);
	// Authorizing confirms the sale and takes stock out; it cannot be undone (BR-SAL-08).
	const [confirming, setConfirming] = useState<PendingSale | null>(null);

	// Handling the last sale of the last page leaves that page empty: step back.
	const totalPages = Math.max(1, data?.totalPages ?? 1);
	useEffect(() => {
		if (page > totalPages) setPage(totalPages);
	}, [page, totalPages, setPage]);

	async function handleAuthorize(sale: PendingSale) {
		try {
			await authorize.mutateAsync(sale.id);
			toast.success(`Venta de ${sale.customerName} autorizada y confirmada`);
		} catch (e) {
			toast.error((e as Error).message);
		} finally {
			setConfirming(null);
		}
	}

	return (
		<div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
			<div>
				<h1 className="text-2xl font-semibold tracking-tight">
					Autorizaciones de descuento
				</h1>
				<p className="text-muted-foreground text-sm">
					Ventas con descuento mayor a C$100 por unidad o de mayoreo con
					descuento, de la más antigua a la más nueva. Al autorizar, la venta se
					confirma y sus productos salen de bodega.
				</p>
			</div>

			{isLoading ? (
				<div className="flex flex-col gap-3">
					{Array.from({ length: 3 }).map((_, i) => (
						// biome-ignore lint/suspicious/noArrayIndexKey: skeleton rows
						<Skeleton key={i} className="h-48 w-full" />
					))}
				</div>
			) : sales.length === 0 ? (
				<p className="text-muted-foreground rounded-md border py-8 text-center">
					No hay ventas pendientes de autorizar.
				</p>
			) : (
				<ul className="flex flex-col gap-3">
					{sales.map((sale) => (
						<li key={sale.id}>
							<PendingSaleCard
								sale={sale}
								busy={authorize.isPending && authorize.variables === sale.id}
								onAuthorize={setConfirming}
								onReject={setRejecting}
							/>
						</li>
					))}
				</ul>
			)}

			{data && data.total > 0 && (
				<DataTablePagination
					page={page}
					totalPages={data.totalPages}
					total={data.total}
					pageSize={pageSize}
					onPageChange={setPage}
					onPageSizeChange={setPageSize}
					itemLabel="venta"
				/>
			)}

			<RejectSaleDialog sale={rejecting} onClose={() => setRejecting(null)} />

			<ConfirmDialog
				open={confirming !== null}
				onOpenChange={(open) => {
					if (!open && !authorize.isPending) setConfirming(null);
				}}
				title="¿Autorizar esta venta?"
				description={
					confirming
						? `La venta de ${confirming.customerName} por ${formatMoney(confirming.total)} se confirma y sus productos salen de bodega. Una venta confirmada no se puede anular.`
						: ""
				}
				confirmLabel="Autorizar"
				isLoading={authorize.isPending}
				onConfirm={() => confirming && handleAuthorize(confirming)}
			/>
		</div>
	);
}
