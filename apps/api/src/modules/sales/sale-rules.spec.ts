import { describe, expect, it } from "vitest";
import { Prisma } from "../../../generated/prisma/client.js";
import {
	authorizationReasons,
	requiresAuthorization,
	saleTotals,
} from "./sale-rules.js";

const D = (value: string | number) => new Prisma.Decimal(value);

function line(
	quantity: number,
	unitDiscount: string | number,
	productId = "p1",
) {
	return { productId, quantity, unitDiscount: D(unitDiscount) };
}

describe("BR-SAL-03: does a sale require authorization?", () => {
	it("BR-SAL-03: discount of exactly C$100 on 1 unit does not require it", () => {
		expect(authorizationReasons([line(1, 100)])[0]).toBeNull();
		expect(requiresAuthorization([line(1, 100)])).toBe(false);
	});

	it("BR-SAL-03: discount of C$100.01 on 1 unit requires it", () => {
		expect(authorizationReasons([line(1, "100.01")])[0]).toBe(
			"DISCOUNT_OVER_LIMIT",
		);
		expect(requiresAuthorization([line(1, "100.01")])).toBe(true);
	});

	it("BR-SAL-03 / D-06: 3 units with a C$1 discount require it", () => {
		expect(authorizationReasons([line(3, 1)])[0]).toBe("WHOLESALE_DISCOUNT");
		expect(requiresAuthorization([line(3, 1)])).toBe(true);
	});

	it("BR-SAL-03 / D-06: 3 units without discount do not require it", () => {
		expect(authorizationReasons([line(3, 0)])[0]).toBeNull();
		expect(requiresAuthorization([line(3, 0)])).toBe(false);
	});

	it("BR-SAL-03: 2 units with a C$100 discount do not require it", () => {
		expect(authorizationReasons([line(2, 100)])[0]).toBeNull();
		expect(requiresAuthorization([line(2, 100)])).toBe(false);
	});

	it("BR-SAL-03: one line over the limit is enough for the whole sale", () => {
		expect(requiresAuthorization([line(1, 0), line(5, 0), line(2, 150)])).toBe(
			true,
		);
	});
});

describe("BR-SAL-04: totals", () => {
	it("BR-SAL-04: totals with decimals are exact to the cent (no float drift)", () => {
		// With JS numbers: 3 × 19.99 = 59.97000000000001 and 3 × 0.1 = 0.30000000000000004.
		const totals = saleTotals([
			{ quantity: 3, unitPrice: D("19.99"), unitDiscount: D("0.10") },
			{ quantity: 7, unitPrice: D("1234.57"), unitDiscount: D("99.99") },
		]);

		expect(totals.lineSubtotals.map((v) => v.toFixed(2))).toEqual([
			"59.67", // 3 × (19.99 − 0.10)
			"7942.06", // 7 × (1234.57 − 99.99)
		]);
		expect(totals.subtotal.toFixed(2)).toBe("8701.96"); // 59.97 + 8641.99
		expect(totals.discountTotal.toFixed(2)).toBe("700.23"); // 0.30 + 699.93
		expect(totals.total.toFixed(2)).toBe("8001.73");
		// Line subtotals add up to the sale total.
		expect(
			totals.lineSubtotals.reduce((a, b) => a.plus(b), D(0)).toFixed(2),
		).toBe(totals.total.toFixed(2));
	});

	it("BR-SAL-04: rounds half-up to 2 decimals", () => {
		const totals = saleTotals([
			{ quantity: 1, unitPrice: D("10.005"), unitDiscount: D("0.125") },
		]);
		expect(totals.subtotal.toFixed(2)).toBe("10.01");
		expect(totals.discountTotal.toFixed(2)).toBe("0.13");
		expect(totals.lineSubtotals[0].toFixed(2)).toBe("9.88");
	});

	it("BR-SAL-04: a sale without discounts has total = subtotal", () => {
		const totals = saleTotals([
			{ quantity: 2, unitPrice: D("8500"), unitDiscount: D(0) },
		]);
		expect(totals.subtotal.toFixed(2)).toBe("17000.00");
		expect(totals.discountTotal.toFixed(2)).toBe("0.00");
		expect(totals.total.toFixed(2)).toBe("17000.00");
	});
});

describe("D-15: wholesale units count per product across lines", () => {
	it("D-15: 2 + 1 discounted units of the same product require authorization", () => {
		const lines = [line(2, 10, "fridge"), line(1, 10, "fridge")];
		expect(authorizationReasons(lines)).toEqual([
			"WHOLESALE_DISCOUNT",
			"WHOLESALE_DISCOUNT",
		]);
		expect(requiresAuthorization(lines)).toBe(true);
	});

	it("D-15: 2 + 1 discounted units of different products do not", () => {
		expect(
			requiresAuthorization([line(2, 10, "fridge"), line(1, 10, "blender")]),
		).toBe(false);
	});

	it("D-15: the undiscounted line of a wholesale product needs nothing", () => {
		expect(
			authorizationReasons([line(2, 10, "fridge"), line(1, 0, "fridge")]),
		).toEqual(["WHOLESALE_DISCOUNT", null]);
	});
});
