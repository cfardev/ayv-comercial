import { IconFileSpreadsheet, IconFileText } from "@tabler/icons-react";
import { useState } from "react";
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
import { usePaginationState } from "@/hooks/use-pagination-state";
import { useAuth } from "@/lib/auth-context.js";
import { PERMISSION_KEYS } from "@/lib/permission-keys.js";
import {
	MovementsTable,
	ProductCombobox,
	UserCombobox,
} from "@/modules/inventory-movements/components/index.js";
import {
	fetchAllMovementsForExport,
	useInventoryMovements,
} from "@/modules/inventory-movements/hooks/use-inventory-movements.js";
import type {
	InventoryMovementFilters,
	MovementType,
	ReferenceType,
} from "@/modules/inventory-movements/types/api.js";
import {
	exportMovementsToExcel,
	exportMovementsToPdf,
} from "@/modules/inventory-movements/utils/export-movements.js";
import { MOVEMENT_TYPE_LABELS } from "@/modules/inventory-movements/utils/movement-labels.js";
import { useWarehouses } from "@/modules/inventory-stock/hooks/use-stock.js";

const ALL = "ALL";
const NO_FILTERS = {
	movementType: ALL,
	productId: "",
	warehouseId: ALL,
	createdBy: "",
	startDate: "",
	endDate: "",
};

/** Page filters → API filters ("ALL" and empty values are dropped). */
function toApiFilters(filters: typeof NO_FILTERS): InventoryMovementFilters {
	return {
		...filters,
		movementType:
			filters.movementType === ALL
				? undefined
				: (filters.movementType as MovementType),
		warehouseId: filters.warehouseId === ALL ? undefined : filters.warehouseId,
	};
}

const REFERENCE_PERMISSIONS = {
	INVENTORY_ENTRY: PERMISSION_KEYS.INVENTORY_ENTRIES_READ,
	SALE: PERMISSION_KEYS.SALES_READ_OWN,
} as const;

export function InventoryMovementsPage() {
	const { can } = useAuth();
	const [filters, setFilters] = useState(NO_FILTERS);
	const { page, setPage, pageSize, setPageSize, resetPage } =
		usePaginationState();
	const [sortBy, setSortBy] = useState("createdAt");
	const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
	const [isExporting, setIsExporting] = useState(false);

	const { data: warehouses = [] } = useWarehouses();
	const apiFilters = { ...toApiFilters(filters), sortBy, sortOrder };
	const { data: movementsData, isLoading } = useInventoryMovements({
		...apiFilters,
		page,
		limit: pageSize,
	});

	function updateFilters(patch: Partial<typeof NO_FILTERS>) {
		setFilters((current) => ({ ...current, ...patch }));
		resetPage();
	}

	function handleSort(column: string) {
		if (sortBy === column) {
			setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
		} else {
			setSortBy(column);
			setSortOrder("desc");
		}
	}

	async function handleExport(format: "excel" | "pdf") {
		setIsExporting(true);
		try {
			const data = await fetchAllMovementsForExport(apiFilters);
			if (data.length === 0) {
				alert("No hay movimientos para exportar con los filtros actuales.");
				return;
			}
			if (format === "excel") {
				exportMovementsToExcel(data);
			} else {
				exportMovementsToPdf(data);
			}
		} catch {
			alert("Error al exportar los movimientos. Intente nuevamente.");
		} finally {
			setIsExporting(false);
		}
	}

	const hasFilters = JSON.stringify(filters) !== JSON.stringify(NO_FILTERS);

	if (!can(PERMISSION_KEYS.INVENTORY_MOVEMENTS_READ)) {
		return (
			<p className="text-sm text-muted-foreground">
				No tienes permisos para ver movimientos de inventario.
			</p>
		);
	}

	return (
		<div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
			<div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
				<div>
					<h1 className="text-2xl font-semibold tracking-tight">
						Movimientos de inventario
					</h1>
					<p className="text-muted-foreground text-sm">
						Entradas por compra y salidas por venta, por bodega (
						{movementsData?.total ?? 0} en esta vista).
					</p>
				</div>
				<div className="flex items-center gap-2">
					<Button
						type="button"
						variant="outline"
						className="h-11 cursor-pointer gap-2 md:h-9"
						disabled={isExporting}
						onClick={() => handleExport("excel")}
					>
						<IconFileSpreadsheet className="size-4" />
						{isExporting ? "Exportando..." : "Excel"}
					</Button>
					<Button
						type="button"
						variant="outline"
						className="h-11 cursor-pointer gap-2 md:h-9"
						disabled={isExporting}
						onClick={() => handleExport("pdf")}
					>
						<IconFileText className="size-4" />
						{isExporting ? "Exportando..." : "PDF"}
					</Button>
				</div>
			</div>

			<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
				<div className="lg:col-span-2">
					<ProductCombobox
						value={filters.productId}
						onValueChange={(productId) => updateFilters({ productId })}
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
				<Select
					value={filters.movementType}
					onValueChange={(movementType) => updateFilters({ movementType })}
				>
					<SelectTrigger
						aria-label="Tipo de movimiento"
						className="w-full cursor-pointer data-[size=default]:h-11 md:data-[size=default]:h-9 lg:col-span-2"
					>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value={ALL} className="cursor-pointer">
							Todos los tipos
						</SelectItem>
						{Object.entries(MOVEMENT_TYPE_LABELS).map(([value, label]) => (
							<SelectItem key={value} value={value} className="cursor-pointer">
								{label}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				<div className="lg:col-span-2">
					<UserCombobox
						value={filters.createdBy}
						onValueChange={(createdBy) => updateFilters({ createdBy })}
					/>
				</div>
				<div className="flex items-center gap-2 lg:col-span-2">
					<Label
						htmlFor="movements-from"
						className="text-muted-foreground w-12 shrink-0 font-normal"
					>
						Desde
					</Label>
					<Input
						id="movements-from"
						type="date"
						className="h-11 md:h-9"
						value={filters.startDate}
						onChange={(e) => updateFilters({ startDate: e.target.value })}
					/>
				</div>
				<div className="flex items-center gap-2 lg:col-span-2">
					<Label
						htmlFor="movements-to"
						className="text-muted-foreground w-12 shrink-0 font-normal"
					>
						Hasta
					</Label>
					<Input
						id="movements-to"
						type="date"
						className="h-11 md:h-9"
						value={filters.endDate}
						onChange={(e) => updateFilters({ endDate: e.target.value })}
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

			<MovementsTable
				items={movementsData?.data ?? []}
				isLoading={isLoading}
				sortBy={sortBy}
				sortOrder={sortOrder}
				onSort={handleSort}
				canOpenReference={(type: ReferenceType) =>
					can(REFERENCE_PERMISSIONS[type])
				}
			/>

			<DataTablePagination
				page={page}
				totalPages={movementsData?.totalPages ?? 1}
				total={movementsData?.total ?? 0}
				pageSize={pageSize}
				onPageChange={setPage}
				onPageSizeChange={setPageSize}
				itemLabel="movimiento"
			/>
		</div>
	);
}
