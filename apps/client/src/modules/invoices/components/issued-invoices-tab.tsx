import { IconPrinter } from "@tabler/icons-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { DataTablePagination } from "@/components/data-table-pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { useDebounce } from "@/hooks/use-debounce.js";
import { usePaginationState } from "@/hooks/use-pagination-state";
import { formatMoney } from "@/modules/products/utils/format-money.js";
import { formatSaleDate } from "@/modules/sales/utils/format-sale-date.js";
import { useInvoices } from "../hooks/use-invoices.js";

const NO_FILTERS = { number: "", customer: "", from: "", to: "" };

/** «Emitidas» (BR-FAC-06): search by number, customer or date; every invoice can be reprinted. */
export function IssuedInvoicesTab() {
	const navigate = useNavigate();
	const [filters, setFilters] = useState(NO_FILTERS);
	const debounced = useDebounce(filters, 300);
	const { page, setPage, pageSize, setPageSize, resetPage } =
		usePaginationState();
	const number = Number(debounced.number);
	const { data, isLoading } = useInvoices({
		// "0" or "000000" is no invoice number: the API rejects it, so it does not filter.
		number: number >= 1 ? number : undefined,
		customer: debounced.customer.trim(),
		from: debounced.from,
		to: debounced.to,
		page,
		limit: pageSize,
	});
	const invoices = data?.data ?? [];

	function updateFilters(patch: Partial<typeof NO_FILTERS>) {
		setFilters((current) => ({ ...current, ...patch }));
		resetPage();
	}

	const hasFilters = JSON.stringify(filters) !== JSON.stringify(NO_FILTERS);
	const openInvoice = (id: string) => navigate(`/facturacion/${id}`);

	return (
		<div className="flex flex-col gap-4">
			<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
				<Input
					inputMode="numeric"
					aria-label="Número de factura"
					placeholder="N.º de factura"
					className="h-11 md:h-9"
					value={filters.number}
					onChange={(e) =>
						updateFilters({ number: e.target.value.replace(/\D/g, "") })
					}
				/>
				<Input
					type="search"
					aria-label="Cliente, RUC o cédula"
					placeholder="Cliente, RUC o cédula…"
					className="h-11 md:h-9"
					value={filters.customer}
					onChange={(e) => updateFilters({ customer: e.target.value })}
				/>
				<div className="flex items-center gap-2">
					<Label
						htmlFor="invoices-from"
						className="text-muted-foreground w-12 shrink-0 font-normal"
					>
						Desde
					</Label>
					<Input
						id="invoices-from"
						type="date"
						className="h-11 md:h-9"
						value={filters.from}
						onChange={(e) => updateFilters({ from: e.target.value })}
					/>
				</div>
				<div className="flex items-center gap-2">
					<Label
						htmlFor="invoices-to"
						className="text-muted-foreground w-12 shrink-0 font-normal"
					>
						Hasta
					</Label>
					<Input
						id="invoices-to"
						type="date"
						className="h-11 md:h-9"
						value={filters.to}
						onChange={(e) => updateFilters({ to: e.target.value })}
					/>
				</div>
				{hasFilters && (
					<Button
						type="button"
						variant="ghost"
						className="h-11 cursor-pointer md:h-9"
						onClick={() => updateFilters(NO_FILTERS)}
					>
						Limpiar filtros
					</Button>
				)}
			</div>

			{isLoading ? (
				<div className="flex flex-col gap-2">
					{["sk-1", "sk-2", "sk-3"].map((key) => (
						<Skeleton key={key} className="h-16 w-full" />
					))}
				</div>
			) : invoices.length === 0 ? (
				<p className="text-muted-foreground rounded-lg border py-10 text-center">
					No hay facturas para mostrar.
				</p>
			) : (
				<>
					<ul className="flex flex-col gap-3 md:hidden">
						{invoices.map((invoice) => (
							<li key={invoice.id}>
								<button
									type="button"
									className="flex w-full cursor-pointer flex-col gap-1.5 rounded-lg border p-4 text-left"
									onClick={() => openInvoice(invoice.id)}
								>
									<span className="flex items-start justify-between gap-3">
										<span className="font-semibold tabular-nums">
											N.º {invoice.displayNumber}
										</span>
										<span className="shrink-0 font-medium tabular-nums">
											{formatMoney(invoice.total)}
										</span>
									</span>
									<span className="break-words">{invoice.customerName}</span>
									<span className="text-muted-foreground text-xs">
										{formatSaleDate(invoice.issuedAt)}
									</span>
								</button>
							</li>
						))}
					</ul>

					<div className="hidden rounded-md border md:block">
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Número</TableHead>
									<TableHead>Fecha</TableHead>
									<TableHead>Cliente</TableHead>
									<TableHead className="text-right">Total</TableHead>
									<TableHead className="w-0" />
								</TableRow>
							</TableHeader>
							<TableBody>
								{invoices.map((invoice) => (
									<TableRow key={invoice.id}>
										<TableCell className="font-medium tabular-nums">
											{invoice.displayNumber}
										</TableCell>
										<TableCell>{formatSaleDate(invoice.issuedAt)}</TableCell>
										<TableCell>{invoice.customerName}</TableCell>
										<TableCell className="text-right tabular-nums">
											{formatMoney(invoice.total)}
										</TableCell>
										<TableCell>
											<Button
												type="button"
												variant="outline"
												size="sm"
												className="cursor-pointer gap-2"
												onClick={() => openInvoice(invoice.id)}
											>
												<IconPrinter className="size-4" />
												Ver e imprimir
											</Button>
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					</div>
				</>
			)}

			<DataTablePagination
				page={page}
				totalPages={data?.totalPages ?? 1}
				total={data?.total ?? 0}
				pageSize={pageSize}
				onPageChange={setPage}
				onPageSizeChange={setPageSize}
				itemLabel="factura"
			/>
		</div>
	);
}
