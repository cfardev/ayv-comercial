import { Prisma } from "../../../generated/prisma/client.js";

/** D-04: prices exclude VAT; the invoice adds 15 %. */
export const INVOICE_TAX_RATE = new Prisma.Decimal("0.15");

/** BR-FAC-04: the invoice amounts for a sale total, rounded half-up to 2 decimals. */
export function invoiceAmounts(saleTotal: Prisma.Decimal) {
	const tax = saleTotal
		.times(INVOICE_TAX_RATE)
		.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
	return {
		subtotal: saleTotal,
		taxRate: INVOICE_TAX_RATE,
		tax,
		total: saleTotal.plus(tax),
	};
}

/** BR-FAC-02 / D-10: invoice numbers show with 6 digits (`000001`). */
export function displayNumber(number: number): string {
	return String(number).padStart(6, "0");
}
