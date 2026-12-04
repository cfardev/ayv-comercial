import { NotFoundException } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "../../../generated/prisma/client.js";
import { PrismaService } from "../../common/prisma/prisma.service.js";
import { InventoryStockService } from "./inventory-stock.service.js";

const WAREHOUSES = [
	{ id: "warehouse-1", name: "Bodega 1", location: null },
	{ id: "warehouse-2", name: "Bodega 2", location: null },
];

function makePrismaMock() {
	return {
		product: { findMany: vi.fn(), findFirst: vi.fn() },
		warehouse: { findMany: vi.fn().mockResolvedValue(WAREHOUSES) },
		$queryRaw: vi.fn(),
	};
}

/** Product row as Prisma returns it with the service's include. */
function productRow(overrides: Record<string, unknown> = {}) {
	return {
		id: "prod-1",
		barcode: "7501234567890",
		name: "Refrigeradora 10 pies",
		brandId: "brand-1",
		features: null,
		cost: new Prisma.Decimal("300"),
		price: new Prisma.Decimal("450.5"),
		warrantyMonths: 12,
		lowStockThreshold: 0,
		status: true,
		createdAt: new Date("2026-01-01T00:00:00Z"),
		updatedAt: new Date("2026-01-01T00:00:00Z"),
		brand: { name: "Mabe" },
		stocks: [],
		...overrides,
	};
}

describe("InventoryStockService", () => {
	let service: InventoryStockService;
	let prisma: ReturnType<typeof makePrismaMock>;

	beforeEach(async () => {
		prisma = makePrismaMock();
		const moduleRef = await Test.createTestingModule({
			providers: [
				InventoryStockService,
				{ provide: PrismaService, useValue: prisma },
			],
		}).compile();
		service = moduleRef.get(InventoryStockService);
	});

	async function statusesFor(threshold: number, quantities: [number, number]) {
		prisma.product.findFirst.mockResolvedValue(
			productRow({
				lowStockThreshold: threshold,
				stocks: [
					{ warehouseId: "warehouse-1", quantity: quantities[0] },
					{ warehouseId: "warehouse-2", quantity: quantities[1] },
				],
			}),
		);
		const result = await service.findOne("prod-1");
		return result.stocks.map((s) => s.status);
	}

	it("status is OUT in a warehouse with 0 units, even with a threshold", async () => {
		expect(await statusesFor(5, [0, 0])).toEqual(["OUT", "OUT"]);
	});

	it("BR-ALR-01: status is LOW when 0 < quantity ≤ threshold", async () => {
		expect(await statusesFor(3, [1, 3])).toEqual(["LOW", "LOW"]);
	});

	it("status is AVAILABLE when quantity is above the threshold", async () => {
		expect(await statusesFor(3, [4, 0])).toEqual(["AVAILABLE", "OUT"]);
	});

	it("BR-ALR-01: threshold 0 never yields LOW", async () => {
		expect(await statusesFor(0, [1, 0])).toEqual(["AVAILABLE", "OUT"]);
	});

	it("a product without stock rows shows 0 and OUT in both warehouses", async () => {
		prisma.product.findFirst.mockResolvedValue(productRow({ stocks: [] }));

		const result = await service.findOne("prod-1");

		expect(result.stocks).toEqual([
			{
				warehouseId: "warehouse-1",
				warehouseName: "Bodega 1",
				quantity: 0,
				status: "OUT",
			},
			{
				warehouseId: "warehouse-2",
				warehouseName: "Bodega 2",
				quantity: 0,
				status: "OUT",
			},
		]);
		expect(result.stockTotal).toBe(0);
	});

	it("returns product data without cost, price with 2 decimals (RNF-5)", async () => {
		prisma.product.findFirst.mockResolvedValue(
			productRow({ stocks: [{ warehouseId: "warehouse-2", quantity: 7 }] }),
		);

		const result = await service.findOne("prod-1");

		expect(result).toEqual({
			id: "prod-1",
			barcode: "7501234567890",
			name: "Refrigeradora 10 pies",
			brandName: "Mabe",
			price: "450.50",
			warrantyMonths: 12,
			stocks: [
				expect.objectContaining({ quantity: 0, status: "OUT" }),
				expect.objectContaining({ quantity: 7, status: "AVAILABLE" }),
			],
			stockTotal: 7,
		});
		expect(result).not.toHaveProperty("cost");
	});

	it("findOne only looks up active products and 404s otherwise", async () => {
		prisma.product.findFirst.mockResolvedValue(null);

		await expect(service.findOne("missing")).rejects.toBeInstanceOf(
			NotFoundException,
		);
		expect(prisma.product.findFirst).toHaveBeenCalledWith(
			expect.objectContaining({ where: { id: "missing", status: true } }),
		);
	});

	it("findAll keeps the database order and paginates", async () => {
		prisma.$queryRaw
			.mockResolvedValueOnce([{ id: "prod-2" }, { id: "prod-1" }])
			.mockResolvedValueOnce([{ total: 12 }]);
		prisma.product.findMany.mockResolvedValue([
			productRow({ id: "prod-1" }),
			productRow({ id: "prod-2", name: "Abanico" }),
		]);

		const result = await service.findAll({ page: 2, limit: 10 });

		expect(result.data.map((r) => r.id)).toEqual(["prod-2", "prod-1"]);
		expect(result).toMatchObject({
			total: 12,
			page: 2,
			limit: 10,
			totalPages: 2,
		});
		expect(result.data[0]).not.toHaveProperty("cost");
	});

	it("listWarehouses returns the warehouses ordered by name", async () => {
		await expect(service.listWarehouses()).resolves.toEqual(WAREHOUSES);
		expect(prisma.warehouse.findMany).toHaveBeenCalledWith(
			expect.objectContaining({ orderBy: { name: "asc" } }),
		);
	});
});
