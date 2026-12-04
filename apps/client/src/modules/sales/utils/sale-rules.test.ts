import { describe, expect, it } from "vitest";
import {
	authorizationReasons,
	estimatedTax,
	requiresAuthorization,
	saleTotals,
	toCents,
} from "./sale-rules.js";

// Same cases as apps/api/src/modules/sales/sale-rules.spec.ts, so both copies agree.
const line = (quantity: number, discount: string, productId = "prod-1") => ({
	productId,
	quantity,
	unitDiscountCents: toCents(discount),
});

describe("sale rules (client copy of the API's)", () => {
	it("BR-SAL-03: discount of exactly C$100 on 1 unit does not require it", () => {
		expect(authorizationReasons([line(1, "100")])).toEqual([null]);
	});

	it("BR-SAL-03: discount of C$100.01 on 1 unit requires it", () => {
		expect(authorizationReasons([line(1, "100.01")])).toEqual([
			"DISCOUNT_OVER_LIMIT",
		]);
	});

	it("BR-SAL-03 / D-06: 3 units with a C$1 discount require it", () => {
		expect(authorizationReasons([line(3, "1")])).toEqual([
			"WHOLESALE_DISCOUNT",
		]);
	});

	it("BR-SAL-03 / D-06: 3 units without discount do not require it", () => {
		expect(requiresAuthorization([line(3, "0")])).toBe(false);
	});

	it("BR-SAL-03: 2 units with a C$100 discount do not require it", () => {
		expect(requiresAuthorization([line(2, "100")])).toBe(false);
	});

	it("BR-SAL-03: one line over the limit is enough for the whole sale", () => {
		expect(
			requiresAuthorization([line(1, "0", "a"), line(1, "150", "b")]),
		).toBe(true);
	});

	it("D-15: 2 + 1 discounted units of the same product require authorization", () => {
		expect(
			authorizationReasons([line(2, "5", "fridge"), line(1, "5", "fridge")]),
		).toEqual(["WHOLESALE_DISCOUNT", "WHOLESALE_DISCOUNT"]);
	});

	it("D-15: 2 + 1 discounted units of different products do not", () => {
		expect(
			requiresAuthorization([line(2, "5", "fridge"), line(1, "5", "stove")]),
		).toBe(false);
	});

	it("D-15: the undiscounted line of a wholesale product needs nothing", () => {
		expect(
			authorizationReasons([line(2, "0", "fridge"), line(1, "5", "fridge")]),
		).toEqual([null, "WHOLESALE_DISCOUNT"]);
	});

	it("BR-SAL-04: totals with decimals are exact to the cent (no float drift)", () => {
		const totals = saleTotals([
			{ quantity: 3, unitPriceCents: toCents("19.99"), unitDiscountCents: 0 },
			{
				quantity: 7,
				unitPriceCents: toCents("1234.57"),
				unitDiscountCents: toCents("99.99"),
			},
		]);
		expect(totals.lineSubtotals).toEqual([5997, 794206]);
		expect(totals.subtotal).toBe(5997 + 864199);
		expect(totals.discountTotal).toBe(69993);
		expect(totals.total).toBe(5997 + 794206);
	});

	it("BR-SAL-04: a sale without discounts has total = subtotal", () => {
		const totals = saleTotals([
			{ quantity: 2, unitPriceCents: 1320000, unitDiscountCents: 0 },
		]);
		expect(totals.total).toBe(totals.subtotal);
		expect(totals.discountTotal).toBe(0);
	});

	it("BR-SAL-04: estimated VAT is 15 % of the total, rounded half-up to the cent", () => {
		expect(estimatedTax(10_000)).toBe(1500);
		// 0.10 × 0.15 = 0.015 → 0.02
		expect(estimatedTax(10)).toBe(2);
		// 0.30 × 0.15 = 0.045 → 0.05
		expect(estimatedTax(30)).toBe(5);
	});

	it("toCents reads API money strings and counts blank or invalid input as 0", () => {
		expect(toCents("450.50")).toBe(45050);
		expect(toCents("0.29")).toBe(29);
		expect(toCents("")).toBe(0);
		expect(toCents("abc")).toBe(0);
	});
});
