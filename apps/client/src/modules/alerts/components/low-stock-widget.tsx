import { IconAlertTriangle } from "@tabler/icons-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardAction,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/lib/auth-context.js";
import { PERMISSION_KEYS } from "@/lib/permission-keys.js";
import { StockBadge } from "@/modules/inventory-stock/components/stock-list.js";
import { useLowStockAlerts } from "../hooks/use-alerts.js";

const SHOWN = 5;

function WidgetCard() {
	const { data: alerts = [], isLoading } = useLowStockAlerts();

	return (
		<Card>
			<CardHeader>
				<CardTitle className="flex items-center gap-2">
					<IconAlertTriangle className="size-5 text-amber-500" />
					Alertas de stock bajo
				</CardTitle>
				<CardDescription>
					{isLoading
						? "Cargando…"
						: alerts.length === 0
							? "Ningún producto está en stock bajo."
							: `${alerts.length} ${alerts.length === 1 ? "alerta activa" : "alertas activas"}`}
				</CardDescription>
				<CardAction>
					<Button variant="outline" size="sm" asChild>
						<Link to="/alertas">Ver alertas</Link>
					</Button>
				</CardAction>
			</CardHeader>
			{alerts.length > 0 && (
				<CardContent>
					<ul className="flex flex-col gap-2">
						{alerts.slice(0, SHOWN).map((alert) => (
							<li
								key={`${alert.productId}-${alert.warehouseId}`}
								className="flex flex-wrap items-center justify-between gap-2 text-sm"
							>
								<span className="min-w-0 truncate font-medium">
									{alert.productName}
								</span>
								<StockBadge stock={alert} withWarehouse />
							</li>
						))}
					</ul>
				</CardContent>
			)}
		</Card>
	);
}

/** Home summary of the alerts, for roles with `alerts:read`. */
export function LowStockWidget() {
	const { can } = useAuth();
	return can(PERMISSION_KEYS.ALERTS_READ) ? <WidgetCard /> : null;
}
