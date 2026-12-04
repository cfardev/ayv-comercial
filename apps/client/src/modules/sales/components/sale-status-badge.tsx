import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { SALE_STATUS_LABELS, type SaleStatus } from "../types/api.js";

const SALE_STATUS_COLORS: Record<SaleStatus, string> = {
	IN_PROGRESS: "bg-destructive text-white",
	PENDING_AUTHORIZATION: "bg-amber-500 text-black",
	CONFIRMED: "bg-emerald-600 text-white dark:bg-emerald-500",
	INVOICED: "bg-secondary text-secondary-foreground",
};

export function SaleStatusBadge({ status }: { status: SaleStatus }) {
	return (
		<Badge className={cn("h-auto", SALE_STATUS_COLORS[status])}>
			{SALE_STATUS_LABELS[status]}
		</Badge>
	);
}
