import { IconSearch } from "@tabler/icons-react";
import { useState } from "react";
import { DataTablePagination } from "@/components/data-table-pagination";
import { Input } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { useDebounce } from "@/hooks/use-debounce.js";
import { usePaginationState } from "@/hooks/use-pagination-state";
import {
	STOCK_STATUS_LABELS,
	StockList,
} from "@/modules/inventory-stock/components/stock-list.js";
import {
	useStock,
	useWarehouses,
} from "@/modules/inventory-stock/hooks/use-stock.js";
import type {
	StockStatus,
	StockStatusFilter,
} from "@/modules/inventory-stock/types/api.js";

const DEBOUNCE_DELAY = 300;
const ALL = "ALL";

const STATUS_OPTIONS: [StockStatusFilter, StockStatus][] = [
	["available", "AVAILABLE"],
	["low", "LOW"],
	["out", "OUT"],
];

export function StockPage() {
	const [search, setSearch] = useState("");
	const debouncedSearch = useDebounce(search, DEBOUNCE_DELAY);
	const [stockStatus, setStockStatus] = useState<StockStatusFilter | "ALL">(
		ALL,
	);
	const [warehouseId, setWarehouseId] = useState(ALL);
	const { page, setPage, pageSize, setPageSize, resetPage } =
		usePaginationState();

	const { data: warehouses = [] } = useWarehouses();
	const { data, isLoading } = useStock({
		search: debouncedSearch.trim() || undefined,
		stockStatus: stockStatus === ALL ? undefined : stockStatus,
		// The warehouse only narrows the status filter.
		warehouseId:
			stockStatus === ALL || warehouseId === ALL ? undefined : warehouseId,
		page,
		limit: pageSize,
	});

	return (
		<div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
			<div>
				<h1 className="text-2xl font-semibold tracking-tight">
					Consulta de existencias
				</h1>
				<p className="text-muted-foreground text-sm">
					Disponibilidad, cantidad por bodega y precio vigente de cada producto.
				</p>
			</div>

			<div className="flex flex-col gap-3 md:flex-row md:items-center">
				<div className="relative flex-1">
					<IconSearch className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
					<Input
						type="search"
						autoFocus
						aria-label="Buscar producto"
						placeholder="Buscar por nombre, marca o código de barras…"
						className="h-11 pl-9 text-base md:h-9 md:text-sm"
						value={search}
						onChange={(e) => {
							setSearch(e.target.value);
							resetPage();
						}}
					/>
				</div>

				<Select
					value={stockStatus}
					onValueChange={(v) => {
						setStockStatus(v as StockStatusFilter | "ALL");
						resetPage();
					}}
				>
					<SelectTrigger
						aria-label="Estado"
						className="w-full cursor-pointer md:w-[180px]"
					>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value={ALL} className="cursor-pointer">
							Todos los estados
						</SelectItem>
						{STATUS_OPTIONS.map(([value, status]) => (
							<SelectItem key={value} value={value} className="cursor-pointer">
								{STOCK_STATUS_LABELS[status]}
							</SelectItem>
						))}
					</SelectContent>
				</Select>

				<Select
					value={warehouseId}
					disabled={stockStatus === ALL}
					onValueChange={(v) => {
						setWarehouseId(v);
						resetPage();
					}}
				>
					<SelectTrigger
						aria-label="Bodega del estado"
						className="w-full cursor-pointer md:w-[200px]"
					>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value={ALL} className="cursor-pointer">
							En cualquier bodega
						</SelectItem>
						{warehouses.map((w) => (
							<SelectItem key={w.id} value={w.id} className="cursor-pointer">
								En {w.name}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			</div>

			<StockList items={data?.data ?? []} isLoading={isLoading} />

			<DataTablePagination
				page={page}
				totalPages={data?.totalPages ?? 1}
				total={data?.total ?? 0}
				pageSize={pageSize}
				onPageChange={setPage}
				onPageSizeChange={setPageSize}
				itemLabel="producto"
			/>
		</div>
	);
}
