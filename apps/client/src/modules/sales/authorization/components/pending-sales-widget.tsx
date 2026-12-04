import { IconShieldCheck } from "@tabler/icons-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardAction,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/lib/auth-context.js";
import { PERMISSION_KEYS } from "@/lib/permission-keys.js";
import { usePendingSales } from "../hooks/use-sale-authorizations.js";

function WidgetCard() {
	// One sale is enough: the counter is the page's `total`.
	const { data, isLoading } = usePendingSales(1, 1);
	const count = data?.total ?? 0;

	return (
		<Card>
			<CardHeader>
				<CardTitle className="flex items-center gap-2">
					<IconShieldCheck className="size-5 text-primary" />
					Ventas por autorizar
				</CardTitle>
				<CardDescription>
					{isLoading
						? "Cargando…"
						: count === 0
							? "No hay ventas pendientes de autorizar."
							: `${count} ${count === 1 ? "venta pendiente" : "ventas pendientes"}`}
				</CardDescription>
				<CardAction>
					<Button variant="outline" size="sm" asChild>
						<Link to="/ventas/autorizaciones">Ver autorizaciones</Link>
					</Button>
				</CardAction>
			</CardHeader>
		</Card>
	);
}

/** Home counter of the authorization queue, for roles with `sales:authorize`. */
export function PendingSalesWidget() {
	const { can } = useAuth();
	return can(PERMISSION_KEYS.SALES_AUTHORIZE) ? <WidgetCard /> : null;
}
