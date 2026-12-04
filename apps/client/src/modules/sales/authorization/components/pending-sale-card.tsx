import { IconCheck, IconX } from "@tabler/icons-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/modules/products/utils/format-money.js";
import type { AuthorizationReason, PendingSale } from "../types/api.js";

const REASON_LABELS: Record<AuthorizationReason, string> = {
	DISCOUNT_OVER_LIMIT: "Descuento mayor a C$100",
	WHOLESALE_DISCOUNT: "Mayoreo con descuento",
};

const dateTimeFormat = new Intl.DateTimeFormat("es-NI", {
	dateStyle: "medium",
	timeStyle: "short",
});

interface PendingSaleCardProps {
	sale: PendingSale;
	/** This sale's approval is in flight. */
	busy: boolean;
	onAuthorize: (sale: PendingSale) => void;
	onReject: (sale: PendingSale) => void;
}

/** One sale of the queue: amounts, lines (the ones that need authorization highlighted) and the actions. */
export function PendingSaleCard({
	sale,
	busy,
	onAuthorize,
	onReject,
}: PendingSaleCardProps) {
	return (
		<article className="flex flex-col gap-4 rounded-lg border p-4">
			<div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
				<div className="min-w-0">
					<h2 className="truncate font-medium">{sale.customerName}</h2>
					<p className="text-muted-foreground text-sm">
						Vendedor: {sale.sellerName} ·{" "}
						{dateTimeFormat.format(new Date(sale.createdAt))}
					</p>
				</div>
				<dl className="flex gap-4 text-sm sm:text-right">
					<div>
						<dt className="text-muted-foreground">Descuento total</dt>
						<dd className="font-medium">{formatMoney(sale.discountTotal)}</dd>
					</div>
					<div>
						<dt className="text-muted-foreground">Total</dt>
						<dd className="font-semibold">{formatMoney(sale.total)}</dd>
					</div>
				</dl>
			</div>

			<ul className="flex flex-col gap-2">
				{sale.items.map((item) => (
					<li
						key={item.id}
						className={cn(
							"flex flex-col gap-1 rounded-md border p-3 text-sm",
							item.authorizationReason && "border-amber-500/50 bg-amber-500/10",
						)}
					>
						<div className="flex flex-wrap items-center justify-between gap-2">
							<span className="min-w-0 font-medium">{item.productName}</span>
							{item.authorizationReason && (
								<Badge
									variant="outline"
									className="border-amber-500/60 text-amber-700 dark:text-amber-400"
								>
									{REASON_LABELS[item.authorizationReason]}
								</Badge>
							)}
						</div>
						<p className="text-muted-foreground">
							{item.warehouseName} · {item.quantity} ×{" "}
							{formatMoney(item.unitPrice)} · descuento{" "}
							{formatMoney(item.unitDiscount)} c/u · subtotal{" "}
							{formatMoney(item.subtotal)}
						</p>
					</li>
				))}
			</ul>

			<div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
				<Button
					type="button"
					variant="outline"
					className="h-11 cursor-pointer md:h-9"
					disabled={busy}
					onClick={() => onReject(sale)}
				>
					<IconX data-icon="inline-start" />
					Rechazar
				</Button>
				<Button
					type="button"
					className="h-11 cursor-pointer md:h-9"
					disabled={busy}
					onClick={() => onAuthorize(sale)}
				>
					<IconCheck data-icon="inline-start" />
					{busy ? "Autorizando..." : "Autorizar"}
				</Button>
			</div>
		</article>
	);
}
