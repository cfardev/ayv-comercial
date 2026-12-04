import { IconAdjustments } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { StockBadge } from "@/modules/inventory-stock/components/stock-list.js";
import type { LowStockAlert } from "../types/api.js";

interface LowStockListProps {
	alerts: LowStockAlert[];
	isLoading: boolean;
	/** Shows «Definir umbral» on each alert; leave it out without `products:threshold`. */
	onSetThreshold?: (alert: LowStockAlert) => void;
}

function alertKey(alert: LowStockAlert): string {
	return `${alert.productId}-${alert.warehouseId}`;
}

function SetThresholdButton({
	alert,
	onClick,
}: {
	alert: LowStockAlert;
	onClick: (alert: LowStockAlert) => void;
}) {
	return (
		<Button
			type="button"
			variant="outline"
			size="sm"
			className="cursor-pointer"
			onClick={() => onClick(alert)}
		>
			<IconAdjustments data-icon="inline-start" />
			Definir umbral
		</Button>
	);
}

/** Cards below `md`, a table from `md` up (RNF-2). */
export function LowStockList({
	alerts,
	isLoading,
	onSetThreshold,
}: LowStockListProps) {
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

	if (alerts.length === 0) {
		return (
			<p className="text-muted-foreground rounded-md border py-8 text-center">
				No hay productos con stock bajo.
			</p>
		);
	}

	return (
		<>
			<ul className="flex flex-col gap-3 md:hidden">
				{alerts.map((alert) => (
					<li
						key={alertKey(alert)}
						className="flex flex-col gap-2 rounded-lg border p-4"
					>
						<div className="min-w-0">
							<p className="text-base font-semibold leading-tight">
								{alert.productName}
							</p>
							<p className="text-muted-foreground text-xs">
								{alert.brandName} ·{" "}
								<span className="font-mono">{alert.barcode}</span>
							</p>
						</div>
						<div className="flex flex-wrap items-center gap-2">
							<StockBadge stock={alert} withWarehouse />
							<span className="text-muted-foreground text-xs">
								Umbral: {alert.lowStockThreshold}
							</span>
						</div>
						{onSetThreshold && (
							<SetThresholdButton alert={alert} onClick={onSetThreshold} />
						)}
					</li>
				))}
			</ul>
			<div className="hidden overflow-x-auto rounded-md border md:block">
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>Código</TableHead>
							<TableHead>Producto</TableHead>
							<TableHead>Marca</TableHead>
							<TableHead>Bodega</TableHead>
							<TableHead>Existencias</TableHead>
							<TableHead className="text-right">Umbral</TableHead>
							{onSetThreshold && (
								<TableHead className="text-right">Acciones</TableHead>
							)}
						</TableRow>
					</TableHeader>
					<TableBody>
						{alerts.map((alert) => (
							<TableRow key={alertKey(alert)}>
								<TableCell className="font-mono text-sm">
									{alert.barcode}
								</TableCell>
								<TableCell className="font-medium">
									{alert.productName}
								</TableCell>
								<TableCell className="text-muted-foreground">
									{alert.brandName}
								</TableCell>
								<TableCell>{alert.warehouseName}</TableCell>
								<TableCell>
									<StockBadge stock={alert} />
								</TableCell>
								<TableCell className="text-right tabular-nums">
									{alert.lowStockThreshold}
								</TableCell>
								{onSetThreshold && (
									<TableCell className="text-right">
										<SetThresholdButton
											alert={alert}
											onClick={onSetThreshold}
										/>
									</TableCell>
								)}
							</TableRow>
						))}
					</TableBody>
				</Table>
			</div>
		</>
	);
}
