import { IconHistory } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { formatMoney } from "@/modules/products/utils/format-money.js";
import { useInventoryEntry } from "../hooks/use-inventory-entries.js";
import { formatEntryDate } from "../utils/format-entry-date.js";
import type { CostHistoryTarget } from "./cost-history-dialog.js";

interface EntryDetailDialogProps {
	entryId: string | null;
	onClose: () => void;
	/** Set only for users with `inventory-entries:cost-history`. */
	onShowCostHistory?: (target: CostHistoryTarget) => void;
}

export function EntryDetailDialog({
	entryId,
	onClose,
	onShowCostHistory,
}: EntryDetailDialogProps) {
	const { data: entry, isLoading, error } = useInventoryEntry(entryId);

	return (
		<Dialog
			open={Boolean(entryId)}
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
		>
			<DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
				<DialogHeader>
					<DialogTitle>Detalle de entrada</DialogTitle>
				</DialogHeader>
				{isLoading ? (
					<Skeleton className="h-32 w-full" />
				) : error ? (
					<p className="text-destructive text-sm">{error.message}</p>
				) : entry ? (
					<div className="flex flex-col gap-4">
						<dl className="grid gap-2 text-sm sm:grid-cols-2">
							<div>
								<dt className="text-muted-foreground">Proveedor</dt>
								<dd className="font-medium">{entry.supplierName}</dd>
							</div>
							<div>
								<dt className="text-muted-foreground">Bodega</dt>
								<dd className="font-medium">{entry.warehouseName}</dd>
							</div>
							<div>
								<dt className="text-muted-foreground">Fecha de entrada</dt>
								<dd>{formatEntryDate(entry.entryDate)}</dd>
							</div>
							<div>
								<dt className="text-muted-foreground">Registrado por</dt>
								<dd>{entry.creatorName}</dd>
							</div>
							{entry.notes ? (
								<div className="sm:col-span-2">
									<dt className="text-muted-foreground">Observaciones</dt>
									<dd>{entry.notes}</dd>
								</div>
							) : null}
						</dl>

						<ul className="flex flex-col divide-y rounded-md border">
							{entry.items?.map((item) => (
								<li
									key={item.id}
									className="flex items-center justify-between gap-3 p-3 text-sm"
								>
									<div className="min-w-0">
										<p className="font-medium">{item.productName}</p>
										<p className="text-muted-foreground text-xs">
											<span className="font-mono">{item.productBarcode}</span>
											{" · "}
											{item.quantity} u.
											{item.unitCost !== undefined &&
												` × ${formatMoney(item.unitCost)}`}
										</p>
									</div>
									<div className="flex shrink-0 items-center gap-1">
										{item.unitCost !== undefined && (
											<span className="font-medium tabular-nums">
												{formatMoney(item.quantity * Number(item.unitCost))}
											</span>
										)}
										{onShowCostHistory && (
											<Button
												type="button"
												variant="ghost"
												size="icon"
												className="cursor-pointer"
												aria-label={`Historial de costos de ${item.productName}`}
												title="Historial de costos"
												onClick={() =>
													onShowCostHistory({
														productId: item.productId,
														productName: item.productName,
													})
												}
											>
												<IconHistory className="size-4" />
											</Button>
										)}
									</div>
								</li>
							))}
						</ul>

						{entry.totalCost !== undefined && (
							<p className="flex justify-between text-base font-semibold">
								<span>Total</span>
								<span className="tabular-nums">
									{formatMoney(entry.totalCost)}
								</span>
							</p>
						)}
					</div>
				) : null}
			</DialogContent>
		</Dialog>
	);
}
