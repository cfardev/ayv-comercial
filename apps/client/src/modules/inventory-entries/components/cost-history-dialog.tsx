import { useEffect, useState } from "react";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { ProductCombobox } from "@/modules/inventory-movements/components/product-combobox.js";
import { formatMoney } from "@/modules/products/utils/format-money.js";
import { useCostHistory } from "../hooks/use-inventory-entries.js";
import { formatEntryDate } from "../utils/format-entry-date.js";

export interface CostHistoryTarget {
	productId: string;
	productName: string;
}

interface CostHistoryDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** Product to show first; the user can pick another one. */
	initial?: CostHistoryTarget | null;
}

/** Purchase cost of each entry of a product (ADMIN only, BR-INV-04). */
export function CostHistoryDialog({
	open,
	onOpenChange,
	initial,
}: CostHistoryDialogProps) {
	const [productId, setProductId] = useState("");

	useEffect(() => {
		if (open) setProductId(initial?.productId ?? "");
	}, [open, initial]);

	const { data: rows = [], isLoading, error } = useCostHistory(productId);

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
				<DialogHeader>
					<DialogTitle>Historial de costos</DialogTitle>
					<DialogDescription>
						Costo unitario de cada compra registrada del producto.
					</DialogDescription>
				</DialogHeader>

				<ProductCombobox
					value={productId}
					onValueChange={setProductId}
					fallbackLabel={
						initial?.productId === productId ? initial.productName : undefined
					}
				/>

				{!productId ? (
					<p className="text-muted-foreground text-sm">
						Elige un producto para ver sus compras.
					</p>
				) : isLoading ? (
					<Skeleton className="h-24 w-full" />
				) : error ? (
					<p className="text-destructive text-sm">{error.message}</p>
				) : rows.length === 0 ? (
					<p className="text-muted-foreground py-6 text-center text-sm">
						Producto sin entradas registradas
					</p>
				) : (
					<>
						<ul className="flex flex-col gap-2 md:hidden">
							{rows.map((row) => (
								<li
									key={row.entryId}
									className="flex items-start justify-between gap-3 rounded-lg border p-3 text-sm"
								>
									<div className="min-w-0">
										<p className="font-medium">{row.supplierName}</p>
										<p className="text-muted-foreground text-xs">
											{formatEntryDate(row.entryDate)} · {row.warehouseName} ·{" "}
											{row.quantity} u.
										</p>
									</div>
									<span className="font-semibold tabular-nums">
										{formatMoney(row.unitCost)}
									</span>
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
										<TableHead className="text-right">Cantidad</TableHead>
										<TableHead className="text-right">Costo unitario</TableHead>
									</TableRow>
								</TableHeader>
								<TableBody>
									{rows.map((row) => (
										<TableRow key={row.entryId}>
											<TableCell>{formatEntryDate(row.entryDate)}</TableCell>
											<TableCell>{row.supplierName}</TableCell>
											<TableCell>{row.warehouseName}</TableCell>
											<TableCell className="text-right tabular-nums">
												{row.quantity}
											</TableCell>
											<TableCell className="text-right tabular-nums">
												{formatMoney(row.unitCost)}
											</TableCell>
										</TableRow>
									))}
								</TableBody>
							</Table>
						</div>
					</>
				)}
			</DialogContent>
		</Dialog>
	);
}
