import { IconBell } from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context.js";
import { PERMISSION_KEYS } from "@/lib/permission-keys.js";
import { alertsQueryKeyRoot, useLowStockCount } from "../hooks/use-alerts.js";

function BellLink() {
	const { pathname } = useLocation();
	const queryClient = useQueryClient();
	const { data } = useLowStockCount();
	const count = data?.count ?? 0;

	// biome-ignore lint/correctness/useExhaustiveDependencies: pathname is the trigger, refresh on every navigation (on top of the 60 s polling)
	useEffect(() => {
		void queryClient.invalidateQueries(
			{ queryKey: alertsQueryKeyRoot },
			{ cancelRefetch: false },
		);
	}, [pathname, queryClient]);

	return (
		<Button variant="ghost" size="icon" className="relative" asChild>
			<Link
				to="/alertas"
				aria-label={
					count > 0
						? `Alertas de stock bajo: ${count}`
						: "Alertas de stock bajo"
				}
			>
				<IconBell />
				{count > 0 && (
					<span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-none text-white tabular-nums">
						{count > 99 ? "99+" : count}
					</span>
				)}
			</Link>
		</Button>
	);
}

/** Header bell with the alert count, for roles with `alerts:read` (BR-ALR-02). */
export function LowStockBell() {
	const { can } = useAuth();
	return can(PERMISSION_KEYS.ALERTS_READ) ? <BellLink /> : null;
}
