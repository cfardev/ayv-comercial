import { describe, expect, it } from "vitest";
import type { StockItem } from "@/modules/inventory-stock/types/api.js";
import type { Sale } from "../types/api.js";
import { type SaleFormValues, saleFormSchema } from "../types/schema.js";
import {
	buildSalePayload,
	newSaleLine,
	ruleLines,
	saleToFormValues,
} from "./sale-payload.js";

const fridge: StockItem = {
	id: "fridge",
	barcode: "7501234567890",
	name: "Refrigeradora 10 pies",
	brandName: "Mabe",
	price: "13200.00",
	warrantyMonths: 12,
	stocks: [
		{
			warehouseId: "b1",
			warehouseName: "Bodega 1",
			quantity: 2,
			status: "LOW",
		},
		{
			warehouseId: "b2",
			warehouseName: "Bodega 2",
			quantity: 5,
			status: "AVAILABLE",
		},
	],
	stockTotal: 7,
};

const values: SaleFormValues = {
	customerId: "customer-1",
	withShipping: false,
	shippingAddress: "Del parque 2c al sur",
	items: [
		{ product: fridge, warehouseId: "b2", quantity: "2", unitDiscount: "" },
	],
};

function issuePaths(input: SaleFormValues) {
	const result = saleFormSchema.safeParse(input);
	return result.success ? [] : result.error.issues.map((i) => i.path.join("."));
}

describe("sale form", () => {
	it("a new line takes the warehouse with the most stock, then the next one free", () => {
		expect(newSaleLine(fridge)).toMatchObject({
			warehouseId: "b2",
			quantity: "1",
			unitDiscount: "",
		});
		expect(newSaleLine(fridge, ["b2"]).warehouseId).toBe("b1");
	});

	it("rejects more units than the chosen warehouse has", () => {
		expect(
			issuePaths({
				...values,
				items: [{ ...values.items[0], warehouseId: "b1", quantity: "3" }],
			}),
		).toEqual(["items.0.quantity"]);
	});

	it("BR-SAL-02: rejects a discount above the unit price", () => {
		expect(
			issuePaths({
				...values,
				items: [{ ...values.items[0], unitDiscount: "13200.01" }],
			}),
		).toEqual(["items.0.unitDiscount"]);
		expect(
			issuePaths({
				...values,
				items: [{ ...values.items[0], unitDiscount: "13200" }],
			}),
		).toEqual([]);
	});

	it("BR-SAL-05: rejects a sale without customer, without lines or with quantity 0", () => {
		expect(issuePaths({ ...values, customerId: "" })).toEqual(["customerId"]);
		expect(issuePaths({ ...values, items: [] })).toEqual(["items"]);
		expect(
			issuePaths({ ...values, items: [{ ...values.items[0], quantity: "0" }] }),
		).toEqual(["items.0.quantity"]);
	});

	it("flags the same product twice from the same warehouse", () => {
		expect(
			issuePaths({
				...values,
				items: [
					{ ...values.items[0], quantity: "1" },
					{ ...values.items[0], quantity: "1" },
				],
			}),
		).toEqual(["items.1.warehouseId"]);
	});

	it("BR-SAL-09: shipping is optional, but a sale with shipping needs an address", () => {
		expect(issuePaths(values)).toEqual([]);
		expect(
			issuePaths({ ...values, withShipping: true, shippingAddress: "  " }),
		).toEqual(["shippingAddress"]);
	});

	it("BR-SAL-09: the payload carries the address only for a sale with shipping", () => {
		expect(buildSalePayload(values)).toEqual({
			customerId: "customer-1",
			items: [
				{
					productId: "fridge",
					warehouseId: "b2",
					quantity: 2,
					unitDiscount: 0,
				},
			],
		});
		expect(
			buildSalePayload({ ...values, withShipping: true }).shippingAddress,
		).toBe("Del parque 2c al sur");
	});

	it("D-15: rule lines feed the shared rules; incomplete input counts as 0", () => {
		expect(
			ruleLines([
				{
					product: fridge,
					warehouseId: "b1",
					quantity: "2",
					unitDiscount: "5",
				},
				{ product: fridge, warehouseId: "b2", quantity: "x", unitDiscount: "" },
			]),
		).toEqual([
			{
				productId: "fridge",
				quantity: 2,
				unitPriceCents: 1320000,
				unitDiscountCents: 500,
			},
			{
				productId: "fridge",
				quantity: 0,
				unitPriceCents: 1320000,
				unitDiscountCents: 0,
			},
		]);
	});

	it("a rejected sale reopens with its lines, address and current stock; gone products drop", () => {
		const sale = {
			customerId: "customer-1",
			shippingAddress: "Km 5 carretera norte",
			items: [
				{
					productId: "fridge",
					warehouseId: "b1",
					quantity: 1,
					unitDiscount: "150.00",
				},
				{
					productId: "gone",
					warehouseId: "b1",
					quantity: 1,
					unitDiscount: "0.00",
				},
			],
		} as Sale;
		expect(saleToFormValues(sale, [fridge])).toEqual({
			customerId: "customer-1",
			withShipping: true,
			shippingAddress: "Km 5 carretera norte",
			items: [
				{
					product: fridge,
					warehouseId: "b1",
					quantity: "1",
					unitDiscount: "150.00",
				},
			],
		});
	});
});
