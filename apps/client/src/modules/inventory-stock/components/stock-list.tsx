import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/modules/products/utils/format-money.js";
import type { StockItem, StockStatus, WarehouseStock } from "../types/api.js";

export const STOCK_STATUS_LABELS: Record<StockStatus, string> = {
	AVAILABLE: "Disponible",
	LOW: "Stock bajo",
	OUT: "Sin existencias",
};

const STOCK_STATUS_COLORS: Record<StockStatus, string> = {
	AVAILABLE: "bg-emerald-600 text-white dark:bg-emerald-500",
	LOW: "bg-amber-500 text-black",
	OUT: "bg-destructive text-white",
};

function warrantyLabel(months: number): string {
	if (months === 0) return "Sin garantía";
	return months === 1 ? "1 mes de garantía" : `${months} meses de garantía`;
}

export function StockBadge({
	stock,
	withWarehouse,
}: {
	stock: WarehouseStock;
	withWarehouse?: boolean;
}) {
	return (
		<Badge
			className={cn(
				"h-auto whitespace-normal",
				STOCK_STATUS_COLORS[stock.status],
			)}
		>
			{withWarehouse && `${stock.warehouseName}: `}
			<span className="tabular-nums">{stock.quantity}</span>
			{` · ${STOCK_STATUS_LABELS[stock.status]}`}
		</Badge>
	);
}

function StockCard({ item }: { item: StockItem }) {
	return (
		<li className="flex flex-col gap-2 rounded-lg border p-4">
			<div className="flex items-start justify-between gap-3">
				<div className="min-w-0">
					<p className="text-base font-semibold leading-tight">{item.name}</p>
					<p className="text-muted-foreground text-xs">
						{item.brandName} · <span className="font-mono">{item.barcode}</span>
					</p>
				</div>
				<p className="text-lg font-semibold whitespace-nowrap tabular-nums">
					{formatMoney(item.price)}
				</p>
			</div>
			<div className="flex flex-wrap gap-2">
				{item.stocks.map((stock) => (
					<StockBadge key={stock.warehouseId} stock={stock} withWarehouse />
				))}
			</div>
			<p className="text-muted-foreground text-xs">
				{warrantyLabel(item.warrantyMonths)} · Total: {item.stockTotal}
			</p>
		</li>
	);
}

function StockTable({ items }: { items: StockItem[] }) {
	const warehouses = items[0]?.stocks ?? [];
	return (
		<div className="overflow-x-auto rounded-md border">
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>Código</TableHead>
						<TableHead>Producto</TableHead>
						<TableHead>Marca</TableHead>
						<TableHead className="text-right">Precio</TableHead>
						<TableHead>Garantía</TableHead>
						{warehouses.map((w) => (
							<TableHead key={w.warehouseId}>{w.warehouseName}</TableHead>
						))}
						<TableHead className="text-right">Total</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{items.map((item) => (
						<TableRow key={item.id}>
							<TableCell className="font-mono text-sm">
								{item.barcode}
							</TableCell>
							<TableCell className="font-medium">{item.name}</TableCell>
							<TableCell className="text-muted-foreground">
								{item.brandName}
							</TableCell>
							<TableCell className="text-right tabular-nums">
								{formatMoney(item.price)}
							</TableCell>
							<TableCell className="text-muted-foreground">
								{warrantyLabel(item.warrantyMonths)}
							</TableCell>
							{item.stocks.map((stock) => (
								<TableCell key={stock.warehouseId}>
									<StockBadge stock={stock} />
								</TableCell>
							))}
							<TableCell className="text-right font-medium tabular-nums">
								{item.stockTotal}
							</TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>
		</div>
	);
}

/** Large cards below `md`, a table from `md` up (RNF-2). */
export function StockList({
	items,
	isLoading,
}: {
	items: StockItem[];
	isLoading: boolean;
}) {
	if (isLoading) {
		return (
			<div className="flex flex-col gap-3">
				{Array.from({ length: 4 }).map((_, i) => (
					// biome-ignore lint/suspicious/noArrayIndexKey: skeleton rows
					<Skeleton key={i} className="h-24 w-full md:h-10" />
				))}
			</div>
		);
	}

	if (items.length === 0) {
		return (
			<p className="text-muted-foreground rounded-md border py-8 text-center">
				Sin resultados
			</p>
		);
	}

	return (
		<>
			<ul className="flex flex-col gap-3 md:hidden">
				{items.map((item) => (
					<StockCard key={item.id} item={item} />
				))}
			</ul>
			<div className="hidden md:block">
				<StockTable items={items} />
			</div>
		</>
	);
}
