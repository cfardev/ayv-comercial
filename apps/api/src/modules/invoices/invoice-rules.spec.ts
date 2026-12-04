import { describe, expect, it } from "vitest";
import { Prisma } from "../../../generated/prisma/client.js";
import { displayNumber, invoiceAmounts } from "./invoice-rules.js";

function amounts(saleTotal: string) {
	const a = invoiceAmounts(new Prisma.Decimal(saleTotal));
	return {
		subtotal: a.subtotal.toFixed(2),
		taxRate: a.taxRate.toString(),
		tax: a.tax.toFixed(2),
		total: a.total.toFixed(2),
	};
}

describe("BR-FAC-04: invoice amounts", () => {
	it.each([
		// sale total, tax, invoice total
		["1000.00", "150.00", "1150.00"],
		["19.99", "3.00", "22.99"], // 2.9985 → 3.00
		["31150.50", "4672.58", "35823.08"], // 4672.575 → 4672.58
		["1234.30", "185.15", "1419.45"], // 185.145: half-up, not half-even (185.14)
		["0.03", "0.00", "0.03"], // 0.0045 → 0.00
		["0.00", "0.00", "0.00"],
	])("sale total %s → tax %s, total %s", (saleTotal, tax, total) => {
		expect(amounts(saleTotal)).toEqual({
			subtotal: saleTotal,
			taxRate: "0.15",
			tax,
			total,
		});
	});
});

describe("BR-FAC-02: display number", () => {
	it.each([
		[1, "000001"],
		[42, "000042"],
		[999999, "999999"],
		[1000000, "1000000"],
	])("%i → %s", (number, shown) => {
		expect(displayNumber(number)).toBe(shown);
	});
});
