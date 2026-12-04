import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { getVisibleNavItems } from "@/layouts/nav-items";
import { useAuth } from "@/lib/auth-context";
import { LowStockWidget } from "@/modules/alerts/components/low-stock-widget.js";
import { PendingSalesWidget } from "@/modules/sales/authorization/components/pending-sales-widget.js";

export function DashboardHomePage() {
	const { user, can } = useAuth();
	const shortcuts = getVisibleNavItems(can).filter((item) => item.url !== "/");

	return (
		<div className="flex flex-col gap-6">
			<div>
				<h1 className="text-xl font-semibold tracking-tight">
					Hola, {user?.fullName}
				</h1>
				<p className="text-sm text-muted-foreground">Accesos rápidos</p>
			</div>

			<PendingSalesWidget />
			<LowStockWidget />

			<nav
				aria-label="Accesos rápidos"
				className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
			>
				{shortcuts.map((item) => (
					<Link
						key={item.url}
						to={item.url}
						className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
					>
						<Card className="h-full transition-colors hover:bg-muted/50">
							<CardContent className="flex flex-col items-start gap-3">
								<div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
									<item.icon className="size-5" />
								</div>
								<span className="text-sm font-medium">{item.title}</span>
							</CardContent>
						</Card>
					</Link>
				))}
			</nav>
		</div>
	);
}
