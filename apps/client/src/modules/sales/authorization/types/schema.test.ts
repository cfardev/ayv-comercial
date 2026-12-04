import { describe, expect, it } from "vitest";
import { rejectSaleSchema } from "./schema.js";

describe("rejectSaleSchema", () => {
	it("BR-SAL-06: accepts a reason of 5 to 300 characters and trims it", () => {
		expect(rejectSaleSchema.parse({ reason: "  Muy alto  " }).reason).toBe(
			"Muy alto",
		);
		expect(
			rejectSaleSchema.safeParse({ reason: "a".repeat(300) }).success,
		).toBe(true);
	});

	it.each([
		"",
		"   abcd   ",
		"a".repeat(301),
	])("BR-SAL-06: rejects «%s»", (reason) => {
		expect(rejectSaleSchema.safeParse({ reason }).success).toBe(false);
	});
});
