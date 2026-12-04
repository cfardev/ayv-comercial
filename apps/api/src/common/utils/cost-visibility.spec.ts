import { describe, expect, it } from "vitest";
import { PERMISSION_KEYS } from "../../auth/permissions/permission-keys.js";
import { canViewCost, stripCost } from "./cost-visibility.js";

describe("canViewCost", () => {
	it("allows only ADMIN to see product cost", () => {
		expect(canViewCost("ADMIN")).toBe(true);
		expect(canViewCost("SELLER")).toBe(false);
		expect(canViewCost("INVENTORY")).toBe(false);
		expect(canViewCost("BILLING")).toBe(false);
	});

	it("denies a missing role", () => {
		expect(canViewCost(undefined)).toBe(false);
	});

	it("checks the given cost permission (entry cost history)", () => {
		const permission = PERMISSION_KEYS.INVENTORY_ENTRIES_COST_HISTORY;
		expect(canViewCost("ADMIN", permission)).toBe(true);
		expect(canViewCost("INVENTORY", permission)).toBe(false);
	});
});

describe("stripCost", () => {
	const product = {
		id: "p1",
		name: "Licuadora",
		price: "50.00",
		cost: "30.00",
	};

	it("removes cost from an object and leaves the input untouched", () => {
		expect(stripCost(product)).toEqual({
			id: "p1",
			name: "Licuadora",
			price: "50.00",
		});
		expect(product.cost).toBe("30.00");
	});

	it("removes cost and unitCost from every item of a list", () => {
		const items = [
			{ productId: "p1", quantity: 2, unitCost: "30.00" },
			{ productId: "p2", quantity: 1, unitCost: "12.50", cost: "12.50" },
		];
		const result = stripCost(items);
		expect(result).toEqual([
			{ productId: "p1", quantity: 2 },
			{ productId: "p2", quantity: 1 },
		]);
		for (const item of result) {
			expect(item).not.toHaveProperty("cost");
			expect(item).not.toHaveProperty("unitCost");
		}
	});

	it("keeps cost for a user with permission (visibility decided by canViewCost)", () => {
		const data = canViewCost("ADMIN") ? product : stripCost(product);
		expect(data).toHaveProperty("cost", "30.00");

		const hidden = canViewCost("INVENTORY") ? product : stripCost(product);
		expect(hidden).not.toHaveProperty("cost");
	});
});
