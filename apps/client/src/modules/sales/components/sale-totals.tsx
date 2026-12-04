import { formatMoney } from "@/modules/products/utils/format-money.js";
import { estimatedTax, TAX_RATE_PERCENT } from "../utils/sale-rules.js";

const cents = (value: number) => formatMoney(value / 100);

/** BR-SAL-04 summary, amounts in cents: the sale total is without VAT; the UI adds the estimate. */
export function SaleTotals({
	subtotal,
	discountTotal,
	total,
}: {
	subtotal: number;
	discountTotal: number;
	total: number;
}) {
	const tax = estimatedTax(total);
	return (
		<dl className="flex flex-col gap-2 rounded-lg bg-muted px-4 py-3 text-sm">
			<div className="flex justify-between gap-4">
				<dt>Subtotal</dt>
				<dd className="tabular-nums">{cents(subtotal)}</dd>
			</div>
			<div className="flex justify-between gap-4">
				<dt>Descuento</dt>
				<dd className="tabular-nums">− {cents(discountTotal)}</dd>
			</div>
			<div className="flex justify-between gap-4 font-medium">
				<dt>Total</dt>
				<dd className="tabular-nums">{cents(total)}</dd>
			</div>
			<div className="text-muted-foreground flex justify-between gap-4">
				<dt>IVA {TAX_RATE_PERCENT} % (estimado)</dt>
				<dd className="tabular-nums">{cents(tax)}</dd>
			</div>
			<div className="flex justify-between gap-4 border-t pt-2 text-base font-semibold">
				<dt>Total a pagar</dt>
				<dd className="tabular-nums">{cents(total + tax)}</dd>
			</div>
		</dl>
	);
}
