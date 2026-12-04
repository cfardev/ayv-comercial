import { describe, expect, it } from "vitest";
import { thresholdFormSchema } from "./schema.js";

function parse(lowStockThreshold: string) {
	return thresholdFormSchema.safeParse({
		productId: "prod-1",
		lowStockThreshold,
	});
}

describe("thresholdFormSchema", () => {
	it("accepts whole numbers from 0 to 100 000 and outputs a number", () => {
		expect(parse("0").data?.lowStockThreshold).toBe(0);
		expect(parse(" 100000 ").data?.lowStockThreshold).toBe(100_000);
	});

	it.each(["", "-1", "2.5", "100001", "abc"])("rejects «%s»", (value) => {
		expect(parse(value).success).toBe(false);
	});

	it("requires a product", () => {
		expect(
			thresholdFormSchema.safeParse({ productId: "", lowStockThreshold: "3" })
				.success,
		).toBe(false);
	});
});
