import { IconAdjustments } from "@tabler/icons-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context.js";
import { PERMISSION_KEYS } from "@/lib/permission-keys.js";
import { LowStockList } from "@/modules/alerts/components/low-stock-list.js";
import { ThresholdDialog } from "@/modules/alerts/components/threshold-dialog.js";
import { useLowStockAlerts } from "@/modules/alerts/hooks/use-alerts.js";
import type { ThresholdTarget } from "@/modules/alerts/types/api.js";

export function AlertsPage() {
	const { can } = useAuth();
	const canSetThreshold = can(PERMISSION_KEYS.PRODUCTS_THRESHOLD);
	const { data: alerts = [], isLoading } = useLowStockAlerts();

	const [dialogOpen, setDialogOpen] = useState(false);
	const [target, setTarget] = useState<ThresholdTarget | null>(null);

	function openDialog(product: ThresholdTarget | null) {
		setTarget(product);
		setDialogOpen(true);
	}

	return (
		<div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
			<div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
				<div>
					<h1 className="text-2xl font-semibold tracking-tight">
						Alertas de stock bajo
					</h1>
					<p className="text-muted-foreground text-sm">
						Productos que llegaron a su umbral de stock en alguna bodega, de
						menor a mayor cantidad.
					</p>
				</div>
				{canSetThreshold && (
					<Button
						type="button"
						className="cursor-pointer"
						onClick={() => openDialog(null)}
					>
						<IconAdjustments data-icon="inline-start" />
						Definir umbral
					</Button>
				)}
			</div>

			<LowStockList
				alerts={alerts}
				isLoading={isLoading}
				onSetThreshold={
					canSetThreshold
						? (alert) =>
								openDialog({
									id: alert.productId,
									name: alert.productName,
									lowStockThreshold: alert.lowStockThreshold,
								})
						: undefined
				}
			/>

			{canSetThreshold && (
				<ThresholdDialog
					open={dialogOpen}
					onOpenChange={setDialogOpen}
					product={target}
				/>
			)}
		</div>
	);
}
