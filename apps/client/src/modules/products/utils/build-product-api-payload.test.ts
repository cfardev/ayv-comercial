import { describe, expect, it } from "vitest";
import { productFormSchema } from "../types/schema.js";
import {
	buildCreateProductPayload,
	buildUpdateProductPayload,
} from "./build-product-api-payload.js";

const values = productFormSchema.parse({
	barcode: "7501234567890",
	name: "Refrigeradora 10 pies",
	features: "",
	cost: "500",
	price: "450",
	warrantyMonths: "12",
	brandMode: "existing",
	brandId: "brand-1",
	newBrandName: "",
	images: [{ url: "https://example.com/a.png" }],
});

describe("product form payloads", () => {
	it("accepts a price below cost (only a warning)", () => {
		expect(values.price).toBeLessThan(values.cost);
	});

	it("rejects a warranty above 120 months", () => {
		const result = productFormSchema.safeParse({
			...values,
			warrantyMonths: 121,
		});
		expect(result.success).toBe(false);
	});

	it("create sends cost and price", () => {
		expect(buildCreateProductPayload(values)).toMatchObject({
			barcode: "7501234567890",
			cost: 500,
			price: 450,
			warrantyMonths: 12,
			brandId: "brand-1",
		});
	});

	it("edit leaves out cost and price (the API rejects them)", () => {
		const payload = buildUpdateProductPayload(values);
		expect(payload).not.toHaveProperty("cost");
		expect(payload).not.toHaveProperty("price");
		expect(payload.warrantyMonths).toBe(12);
	});
});
