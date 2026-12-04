import { IconAlertTriangle } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { DataTablePagination } from "@/components/data-table-pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useDebounce } from "@/hooks/use-debounce.js";
import { usePaginationState } from "@/hooks/use-pagination-state";
import { formatMoney } from "@/modules/products/utils/format-money.js";
import { formatSaleDate } from "@/modules/sales/utils/format-sale-date.js";
import { usePendingInvoices } from "../hooks/use-invoices.js";
import type { PendingInvoice } from "../types/api.js";
import { isMissingRuc } from "../utils/invoice-format.js";
import { GenerateInvoiceDialog } from "./generate-invoice-dialog.js";

/** «Por facturar»: confirmed sales, oldest first. */
export function PendingInvoicesTab() {
	const [search, setSearch] = useState("");
	const debouncedSearch = useDebounce(search, 300);
	const { page, setPage, pageSize, setPageSize, resetPage } =
		usePaginationState(10);
	const { data, isLoading } = usePendingInvoices({
		search: debouncedSearch.trim(),
		page,
		limit: pageSize,
	});
	const sales = data?.data ?? [];
	const [selected, setSelected] = useState<PendingInvoice | null>(null);

	// Invoicing the last sale of the last page leaves that page empty: step back.
	const totalPages = Math.max(1, data?.totalPages ?? 1);
	useEffect(() => {
		if (page > totalPages) setPage(totalPages);
	}, [page, totalPages, setPage]);

	return (
		<div className="flex flex-col gap-4">
			<Input
				type="search"
				aria-label="Buscar por cliente o vendedor"
				placeholder="Buscar por cliente o vendedor…"
				className="h-11 md:h-9 md:max-w-sm"
				value={search}
				onChange={(e) => {
					setSearch(e.target.value);
					resetPage();
				}}
			/>

			{isLoading ? (
				<div className="flex flex-col gap-3">
					{["sk-1", "sk-2", "sk-3"].map((key) => (
						<Skeleton key={key} className="h-24 w-full" />
					))}
				</div>
			) : sales.length === 0 ? (
				<p className="text-muted-foreground rounded-lg border py-10 text-center">
					No hay ventas por facturar.
				</p>
			) : (
				<ul className="flex flex-col gap-3">
					{sales.map((sale) => (
						<li
							key={sale.saleId}
							className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between"
						>
							<div className="flex min-w-0 flex-col gap-1">
								<span className="font-semibold break-words">
									{sale.customerName}
								</span>
								<span className="text-muted-foreground text-xs">
									{sale.confirmedAt && `${formatSaleDate(sale.confirmedAt)} · `}
									Vendedor: {sale.sellerName}
								</span>
								<span className="tabular-nums">
									Total con IVA: {formatMoney(sale.total)}
								</span>
								{isMissingRuc(sale) && (
									<span className="flex items-center gap-1.5 text-xs text-destructive">
										<IconAlertTriangle className="size-4 shrink-0" />
										Falta el RUC del cliente
									</span>
								)}
							</div>
							<Button
								type="button"
								className="h-11 shrink-0 cursor-pointer md:h-9"
								onClick={() => setSelected(sale)}
							>
								Generar factura
							</Button>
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

			<GenerateInvoiceDialog
				sale={selected}
				onClose={() => setSelected(null)}
			/>
		</div>
	);
}
