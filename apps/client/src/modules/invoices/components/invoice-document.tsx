import { formatMoney } from "@/modules/products/utils/format-money.js";
import { formatSaleDate } from "@/modules/sales/utils/format-sale-date.js";
import type { Invoice } from "../types/api.js";
import {
	COMPANY_INFO,
	customerFields,
	formatTaxRate,
	formatWarranty,
} from "../utils/invoice-format.js";

const hasDiscount = (value: string) => Number(value) > 0;

/**
 * The printable invoice (BR-FAC-07). Fixed light colors: it is a sheet of paper,
 * and dark-theme text would print almost invisible.
 */
export function InvoiceDocument({ invoice }: { invoice: Invoice }) {
	const items = invoice.items ?? [];
	return (
		<article className="mx-auto flex w-full max-w-[816px] flex-col gap-6 rounded-lg bg-white p-5 text-sm text-neutral-900 shadow-sm sm:p-10 print:max-w-none print:rounded-none print:p-0 print:shadow-none">
			<header className="flex flex-col gap-4 border-b border-neutral-300 pb-4 sm:flex-row sm:items-start sm:justify-between print:flex-row print:items-start print:justify-between">
				<div>
					<p className="text-xl font-bold">{COMPANY_INFO.name}</p>
					<p className="text-neutral-600">{COMPANY_INFO.address}</p>
					<p className="text-neutral-600">Tel. {COMPANY_INFO.phone}</p>
				</div>
				<div className="sm:text-right print:text-right">
					<p className="text-xs font-semibold tracking-widest text-neutral-500 uppercase">
						Factura
					</p>
					<p className="text-xl font-bold tabular-nums">
						N.º {invoice.displayNumber}
					</p>
					<p className="text-neutral-600">{formatSaleDate(invoice.issuedAt)}</p>
				</div>
			</header>

			<section aria-label="Cliente">
				<h2 className="mb-2 text-xs font-semibold tracking-widest text-neutral-500 uppercase">
					Cliente
				</h2>
				<dl className="grid gap-x-6 gap-y-1 sm:grid-cols-2 print:grid-cols-2">
					{customerFields(invoice).map((field) => (
						<div key={field.label} className="flex min-w-0 gap-2">
							<dt className="shrink-0 text-neutral-500">{field.label}:</dt>
							<dd className="min-w-0 font-medium break-words">{field.value}</dd>
						</div>
					))}
				</dl>
			</section>

			<section aria-label="Productos">
				<ul className="flex flex-col divide-y divide-neutral-200 border-y border-neutral-200 md:hidden print:hidden">
					{items.map((item, index) => (
						// biome-ignore lint/suspicious/noArrayIndexKey: lines have no id and a product can repeat (one line per warehouse)
						<li key={index} className="flex flex-col gap-0.5 py-2">
							<span className="flex items-start justify-between gap-3">
								<span className="min-w-0 font-medium break-words">
									{item.productName}
								</span>
								<span className="shrink-0 font-medium tabular-nums">
									{formatMoney(item.subtotal)}
								</span>
							</span>
							<span className="text-neutral-600">
								Código {item.productBarcode} · {item.quantity} ×{" "}
								{formatMoney(item.unitPrice)}
								{hasDiscount(item.unitDiscount) &&
									` - ${formatMoney(item.unitDiscount)} c/u`}
							</span>
							<span className="text-neutral-600">
								Garantía: {formatWarranty(item.warrantyMonths)}
							</span>
						</li>
					))}
				</ul>
				<table className="hidden w-full border-collapse md:table print:table">
					<thead>
						<tr className="border-y border-neutral-300 text-left text-xs text-neutral-500">
							<th className="py-2 pr-2 font-semibold">Código</th>
							<th className="py-2 pr-2 font-semibold">Producto</th>
							<th className="py-2 pr-2 text-right font-semibold">Cant.</th>
							<th className="py-2 pr-2 text-right font-semibold">Precio</th>
							<th className="py-2 pr-2 text-right font-semibold">Descuento</th>
							<th className="py-2 pr-2 text-right font-semibold">Subtotal</th>
							<th className="py-2 text-right font-semibold">Garantía</th>
						</tr>
					</thead>
					<tbody>
						{items.map((item, index) => (
							<tr
								// biome-ignore lint/suspicious/noArrayIndexKey: lines have no id and a product can repeat (one line per warehouse)
								key={index}
								className="border-b border-neutral-200 align-top"
							>
								<td className="py-2 pr-2 tabular-nums">
									{item.productBarcode}
								</td>
								<td className="py-2 pr-2">{item.productName}</td>
								<td className="py-2 pr-2 text-right tabular-nums">
									{item.quantity}
								</td>
								<td className="py-2 pr-2 text-right tabular-nums">
									{formatMoney(item.unitPrice)}
								</td>
								<td className="py-2 pr-2 text-right tabular-nums">
									{hasDiscount(item.unitDiscount)
										? formatMoney(item.unitDiscount)
										: "—"}
								</td>
								<td className="py-2 pr-2 text-right tabular-nums">
									{formatMoney(item.subtotal)}
								</td>
								<td className="py-2 text-right whitespace-nowrap">
									{formatWarranty(item.warrantyMonths)}
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</section>

			<div className="flex flex-col-reverse gap-4 sm:flex-row sm:items-end sm:justify-between print:flex-row print:items-end print:justify-between">
				<p>
					<span className="text-neutral-500">Vendedor:</span>{" "}
					<span className="font-medium">{invoice.sellerName}</span>
				</p>
				<dl className="flex w-full flex-col gap-1 sm:w-64 print:w-64">
					<div className="flex justify-between gap-4">
						<dt>Subtotal</dt>
						<dd className="tabular-nums">{formatMoney(invoice.subtotal)}</dd>
					</div>
					<div className="flex justify-between gap-4">
						<dt>IVA {formatTaxRate(invoice.taxRate)}</dt>
						<dd className="tabular-nums">{formatMoney(invoice.tax)}</dd>
					</div>
					<div className="flex justify-between gap-4 border-t border-neutral-300 pt-1 text-base font-bold">
						<dt>Total</dt>
						<dd className="tabular-nums">{formatMoney(invoice.total)}</dd>
					</div>
				</dl>
			</div>
		</article>
	);
}
