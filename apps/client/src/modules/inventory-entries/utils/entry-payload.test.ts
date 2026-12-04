import { describe, expect, it } from "vitest";
import { entryFormSchema } from "../types/schema.js";
import { buildEntryPayload, entryTotal } from "./entry-payload.js";

const values = {
	supplierId: "supplier-1",
	warehouseId: "warehouse-1",
	entryDate: "2026-12-03",
	notes: "  ",
	items: [
		{ productId: "prod-1", quantity: "3", unitCost: "0.10" },
		{ productId: "prod-2", quantity: "2", unitCost: "0.20" },
	],
};

describe("entry form", () => {
	it("total is exact in cents (3 × 0.10 + 2 × 0.20 = 0.70)", () => {
		expect(entryTotal(values.items)).toBe(0.7);
	});

	it("incomplete lines count as 0 in the total", () => {
		expect(
			entryTotal([
				{ quantity: "2", unitCost: "" },
				{ quantity: "", unitCost: "5" },
				{ quantity: "abc", unitCost: "5" },
				{ quantity: "1", unitCost: "1250.5" },
			]),
		).toBe(1250.5);
	});

	it("BR-INV-05: rejects quantity 0, a negative cost and an entry without lines", () => {
		const zeroQuantity = entryFormSchema.safeParse({
			...values,
			items: [{ productId: "prod-1", quantity: "0", unitCost: "10" }],
		});
		const negativeCost = entryFormSchema.safeParse({
			...values,
			items: [{ productId: "prod-1", quantity: "1", unitCost: "-1" }],
		});
		const noLines = entryFormSchema.safeParse({ ...values, items: [] });

		expect(zeroQuantity.success).toBe(false);
		expect(negativeCost.success).toBe(false);
		expect(noLines.success).toBe(false);
	});

	it("flags a product repeated in two lines", () => {
		const result = entryFormSchema.safeParse({
			...values,
			items: [
				{ productId: "prod-1", quantity: "1", unitCost: "10" },
				{ productId: "prod-1", quantity: "2", unitCost: "10" },
			],
		});
		expect(result.success).toBe(false);
		expect(result.error?.issues[0].path).toEqual(["items", 1, "productId"]);
	});

	it("payload converts numbers, drops blank notes and sends the entry date at local noon", () => {
		const payload = buildEntryPayload(entryFormSchema.parse(values));
		expect(payload).toEqual({
			supplierId: "supplier-1",
			warehouseId: "warehouse-1",
			entryDate: new Date(2026, 11, 3, 12).toISOString(),
			items: [
				{ productId: "prod-1", quantity: 3, unitCost: 0.1 },
				{ productId: "prod-2", quantity: 2, unitCost: 0.2 },
			],
		});
	});
});
