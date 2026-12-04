import { IconHistory, IconPlus } from "@tabler/icons-react";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { DataTablePagination } from "@/components/data-table-pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { usePaginationState } from "@/hooks/use-pagination-state";
import { useAuth } from "@/lib/auth-context";
import { PERMISSION_KEYS } from "@/lib/permission-keys";
import {
	CostHistoryDialog,
	type CostHistoryTarget,
} from "@/modules/inventory-entries/components/cost-history-dialog.js";
import { EntryDetailDialog } from "@/modules/inventory-entries/components/entry-detail-dialog.js";
import { SupplierPicker } from "@/modules/inventory-entries/components/supplier-picker.js";
import { useInventoryEntries } from "@/modules/inventory-entries/hooks/use-inventory-entries.js";
import type { InventoryEntry } from "@/modules/inventory-entries/types/api.js";
import { formatEntryDate } from "@/modules/inventory-entries/utils/format-entry-date.js";
import { ProductCombobox } from "@/modules/inventory-movements/components/product-combobox.js";
import { useWarehouses } from "@/modules/inventory-stock/hooks/use-stock.js";
import { formatMoney } from "@/modules/products/utils/format-money.js";

const ALL = "ALL";
const NO_FILTERS = {
	supplierId: "",
	warehouseId: ALL,
	productId: "",
	fromDate: "",
	toDate: "",
};

function linesLabel(entry: InventoryEntry): string {
	const products = entry.itemCount === 1 ? "producto" : "productos";
	return `${entry.itemCount} ${products} · ${entry.totalQuantity} u.`;
}

export function InventoryEntriesPage() {
	const navigate = useNavigate();
	const { can } = useAuth();
	const canCreate = can(PERMISSION_KEYS.INVENTORY_ENTRIES_CREATE);
	const canSeeCost = can(PERMISSION_KEYS.INVENTORY_ENTRIES_COST_HISTORY);

	const [filters, setFilters] = useState(NO_FILTERS);
	// `/inventario/entradas/:id` (kardex reference link) opens that entry's detail.
	const { id: linkedEntryId } = useParams();
	const [selectedEntryId, setSelectedEntryId] = useState<string | null>(
		linkedEntryId ?? null,
	);
	const [costHistory, setCostHistory] = useState<{
		open: boolean;
		initial: CostHistoryTarget | null;
	}>({ open: false, initial: null });
	const { page, setPage, pageSize, setPageSize, resetPage } =
		usePaginationState();

	const { data: warehouses = [] } = useWarehouses();
	const { data, isLoading } = useInventoryEntries({
		...filters,
		warehouseId: filters.warehouseId === ALL ? undefined : filters.warehouseId,
		page,
		limit: pageSize,
	});
	const entries = data?.data ?? [];

	function updateFilters(patch: Partial<typeof NO_FILTERS>) {
		setFilters((current) => ({ ...current, ...patch }));
		resetPage();
	}

	const hasFilters = JSON.stringify(filters) !== JSON.stringify(NO_FILTERS);

	return (
		<div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
			<div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
				<div>
					<h1 className="text-2xl font-semibold tracking-tight">
						Entradas de mercancía
					</h1>
					<p className="text-muted-foreground text-sm">
						Compras recibidas por bodega.
					</p>
				</div>
				<div className="flex flex-col gap-2 sm:flex-row">
					{canSeeCost && (
						<Button
							type="button"
							variant="outline"
							className="h-11 cursor-pointer gap-2 md:h-9"
							onClick={() => setCostHistory({ open: true, initial: null })}
						>
							<IconHistory className="size-4" />
							Historial de costos
						</Button>
					)}
					{canCreate && (
						<Button
							type="button"
							className="h-11 cursor-pointer gap-2 md:h-9"
							onClick={() => navigate("/inventario/entradas/nueva")}
						>
							<IconPlus className="size-4" />
							Nueva entrada
						</Button>
					)}
				</div>
			</div>

			<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
				<div className="lg:col-span-2">
					<SupplierPicker
						value={filters.supplierId}
						onValueChange={(supplierId) => updateFilters({ supplierId })}
						placeholder="Todos los proveedores"
					/>
				</div>
				<Select
					value={filters.warehouseId}
					onValueChange={(warehouseId) => updateFilters({ warehouseId })}
				>
					<SelectTrigger
						aria-label="Bodega"
						className="w-full cursor-pointer data-[size=default]:h-11 md:data-[size=default]:h-9 lg:col-span-2"
					>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value={ALL} className="cursor-pointer">
							Todas las bodegas
						</SelectItem>
						{warehouses.map((w) => (
							<SelectItem key={w.id} value={w.id} className="cursor-pointer">
								{w.name}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				<div className="lg:col-span-2">
					<ProductCombobox
						value={filters.productId}
						onValueChange={(productId) => updateFilters({ productId })}
					/>
				</div>
				<div className="flex items-center gap-2 lg:col-span-2">
					<Label
						htmlFor="entries-from"
						className="text-muted-foreground w-12 shrink-0 font-normal"
					>
						Desde
					</Label>
					<Input
						id="entries-from"
						type="date"
						className="h-11 md:h-9"
						value={filters.fromDate}
						onChange={(e) => updateFilters({ fromDate: e.target.value })}
					/>
				</div>
				<div className="flex items-center gap-2 lg:col-span-2">
					<Label
						htmlFor="entries-to"
						className="text-muted-foreground w-12 shrink-0 font-normal"
					>
						Hasta
					</Label>
					<Input
						id="entries-to"
						type="date"
						className="h-11 md:h-9"
						value={filters.toDate}
						onChange={(e) => updateFilters({ toDate: e.target.value })}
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
			) : entries.length === 0 ? (
				<p className="text-muted-foreground rounded-lg border py-10 text-center text-sm">
					No hay entradas para mostrar.
				</p>
			) : (
				<>
					<ul className="flex flex-col gap-3 md:hidden">
						{entries.map((entry) => (
							<li key={entry.id}>
								<button
									type="button"
									className="flex w-full cursor-pointer flex-col gap-1 rounded-lg border p-4 text-left"
									onClick={() => setSelectedEntryId(entry.id)}
								>
									<span className="flex items-start justify-between gap-3">
										<span className="font-semibold leading-tight">
											{entry.supplierName}
										</span>
										<span className="text-muted-foreground shrink-0 text-xs">
											{formatEntryDate(entry.entryDate)}
										</span>
									</span>
									<span className="text-muted-foreground text-sm">
										{entry.warehouseName} · {linesLabel(entry)}
									</span>
									{entry.totalCost !== undefined && (
										<span className="font-medium tabular-nums">
											{formatMoney(entry.totalCost)}
										</span>
									)}
								</button>
							</li>
						))}
					</ul>

					<div className="hidden rounded-md border md:block">
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Fecha</TableHead>
									<TableHead>Proveedor</TableHead>
									<TableHead>Bodega</TableHead>
									<TableHead>Productos</TableHead>
									{canSeeCost && (
										<TableHead className="text-right">Total</TableHead>
									)}
									<TableHead>Registrado por</TableHead>
									<TableHead className="w-0" />
								</TableRow>
							</TableHeader>
							<TableBody>
								{entries.map((entry) => (
									<TableRow key={entry.id}>
										<TableCell>{formatEntryDate(entry.entryDate)}</TableCell>
										<TableCell className="font-medium">
											{entry.supplierName}
										</TableCell>
										<TableCell>{entry.warehouseName}</TableCell>
										<TableCell>{linesLabel(entry)}</TableCell>
										{canSeeCost && (
											<TableCell className="text-right tabular-nums">
												{entry.totalCost !== undefined
													? formatMoney(entry.totalCost)
													: "—"}
											</TableCell>
										)}
										<TableCell>{entry.creatorName}</TableCell>
										<TableCell>
											<Button
												type="button"
												variant="outline"
												size="sm"
												className="cursor-pointer"
												onClick={() => setSelectedEntryId(entry.id)}
											>
												Detalle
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
				itemLabel="entrada"
			/>

			<EntryDetailDialog
				entryId={selectedEntryId}
				onClose={() => {
					setSelectedEntryId(null);
					if (linkedEntryId)
						navigate("/inventario/entradas", { replace: true });
				}}
				onShowCostHistory={
					canSeeCost
						? (initial) => {
								setSelectedEntryId(null);
								setCostHistory({ open: true, initial });
							}
						: undefined
				}
			/>
			{canSeeCost && (
				<CostHistoryDialog
					open={costHistory.open}
					initial={costHistory.initial}
					onOpenChange={(open) =>
						setCostHistory((current) => ({ ...current, open }))
					}
				/>
			)}
		</div>
	);
}
