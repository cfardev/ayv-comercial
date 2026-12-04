import { Test } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PrismaService } from "../../common/prisma/prisma.service.js";
import { InventoryStockService } from "../inventory-stock/inventory-stock.service.js";
import { AlertsService } from "./alerts.service.js";

const WAREHOUSES = [
	{ id: "warehouse-1", name: "Bodega 1", location: null },
	{ id: "warehouse-2", name: "Bodega 2", location: null },
];

function makePrismaMock() {
	return {
		product: { findMany: vi.fn() },
		warehouse: { findMany: vi.fn().mockResolvedValue(WAREHOUSES) },
	};
}

/** Product as the alerts query selects it; quantities are [Bodega 1, Bodega 2]. */
function product(
	name: string,
	threshold: number,
	quantities: [number, number],
) {
	return {
		id: `id-${name}`,
		barcode: `bc-${name}`,
		name,
		lowStockThreshold: threshold,
		brand: { name: "Mabe" },
		stocks: [
			{ warehouseId: "warehouse-1", quantity: quantities[0] },
			{ warehouseId: "warehouse-2", quantity: quantities[1] },
		],
	};
}

describe("AlertsService", () => {
	let service: AlertsService;
	let prisma: ReturnType<typeof makePrismaMock>;

	beforeEach(async () => {
		prisma = makePrismaMock();
		const moduleRef = await Test.createTestingModule({
			providers: [
				AlertsService,
				InventoryStockService,
				{ provide: PrismaService, useValue: prisma },
			],
		}).compile();
		service = moduleRef.get(AlertsService);
	});

	it("BR-ALR-01: quantity equal to the threshold alerts, one unit above does not", async () => {
		prisma.product.findMany.mockResolvedValue([
			product("Licuadora", 3, [3, 4]),
		]);

		expect(await service.findLowStock()).toEqual([
			{
				productId: "id-Licuadora",
				barcode: "bc-Licuadora",
				productName: "Licuadora",
				brandName: "Mabe",
				warehouseId: "warehouse-1",
				warehouseName: "Bodega 1",
				quantity: 3,
				lowStockThreshold: 3,
				status: "LOW",
			},
		]);
	});

	it("BR-ALR-01: threshold 0 never alerts and an inactive product never alerts", async () => {
		prisma.product.findMany.mockResolvedValue([]);

		await service.findLowStock();

		expect(prisma.product.findMany.mock.calls[0][0].where).toEqual({
			status: true,
			lowStockThreshold: { gt: 0 },
		});
	});

	it("BR-ALR-01: 0 units alert as OUT, also in a warehouse without a Stock row", async () => {
		prisma.product.findMany.mockResolvedValue([
			{ ...product("Cocina", 2, [0, 0]), stocks: [] },
		]);

		const alerts = await service.findLowStock();

		expect(alerts.map((a) => [a.warehouseName, a.quantity, a.status])).toEqual([
			["Bodega 1", 0, "OUT"],
			["Bodega 2", 0, "OUT"],
		]);
	});

	it("orders alerts by quantity, lowest first", async () => {
		prisma.product.findMany.mockResolvedValue([
			product("Abanico", 5, [4, 9]),
			product("Horno", 5, [9, 0]),
			product("Batidora", 5, [2, 9]),
		]);

		const alerts = await service.findLowStock();

		expect(alerts.map((a) => [a.productName, a.quantity])).toEqual([
			["Horno", 0],
			["Batidora", 2],
			["Abanico", 4],
		]);
	});

	it("an alert appears as soon as stock drops to the threshold, with nothing stored (D-08)", async () => {
		prisma.product.findMany.mockResolvedValueOnce([
			product("Lavadora", 3, [4, 5]),
		]);
		expect(await service.countLowStock()).toEqual({ count: 0 });

		// A sale took one unit out of Bodega 1.
		prisma.product.findMany.mockResolvedValueOnce([
			product("Lavadora", 3, [3, 5]),
		]);
		expect(await service.countLowStock()).toEqual({ count: 1 });
	});
});
