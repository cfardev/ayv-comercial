import { Test } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma, SaleStatus } from "../../../generated/prisma/client.js";
import { PrismaService } from "../../common/prisma/prisma.service.js";
import { ReportsService } from "./reports.service.js";

const D = (value: string | number) => new Prisma.Decimal(value);

const PERIOD = { from: "2026-03-01", to: "2026-03-31" };
/** D-16: the period in Nicaragua time (UTC−06:00). */
const PERIOD_RANGE = {
	gte: new Date("2026-03-01T06:00:00.000Z"),
	lte: new Date("2026-04-01T05:59:59.999Z"),
};

function makePrismaMock() {
	return {
		saleItem: { groupBy: vi.fn(), findMany: vi.fn().mockResolvedValue([]) },
		sale: { groupBy: vi.fn() },
		product: { findMany: vi.fn() },
		user: { findMany: vi.fn() },
		inventoryEntryItem: { findMany: vi.fn() },
		inventoryEntry: { findMany: vi.fn() },
	};
}

function product(id: string, name: string, status = true) {
	return {
		id,
		barcode: `bc-${id}`,
		name,
		status,
		brand: { name: "Mabe" },
	};
}

describe("ReportsService", () => {
	let service: ReportsService;
	let prisma: ReturnType<typeof makePrismaMock>;

	beforeEach(async () => {
		prisma = makePrismaMock();
		const moduleRef = await Test.createTestingModule({
			providers: [ReportsService, { provide: PrismaService, useValue: prisma }],
		}).compile();
		service = moduleRef.get(ReportsService);
	});

	describe("productMovement (BR-RPT-01)", () => {
		beforeEach(() => {
			prisma.saleItem.groupBy.mockResolvedValue([
				{ productId: "fridge", _sum: { quantity: 5, subtotal: D("2250.50") } },
				{ productId: "stove", _sum: { quantity: 9, subtotal: D("4000") } },
			]);
		});

		it("BR-RPT-01: counts only CONFIRMED and INVOICED sales, by confirmedAt in the Nicaragua-time period", async () => {
			prisma.product.findMany.mockResolvedValue([]);

			await service.productMovement(PERIOD);

			const { where } = prisma.saleItem.groupBy.mock.calls[0][0];
			// A PENDING_AUTHORIZATION or IN_PROGRESS sale never reaches the sum.
			expect(where.sale.status.in).toEqual([
				SaleStatus.CONFIRMED,
				SaleStatus.INVOICED,
			]);
			expect(where.sale.confirmedAt).toEqual(PERIOD_RANGE);
		});

		it("BR-RPT-01: top orders by units sold, most first, with revenue without tax", async () => {
			prisma.product.findMany.mockResolvedValue([
				product("fridge", "Refrigeradora"),
				product("stove", "Cocina"),
			]);

			const { data } = await service.productMovement(PERIOD);

			expect(prisma.product.findMany.mock.calls[0][0].where).toEqual({
				id: { in: ["fridge", "stove"] },
			});
			expect(data).toEqual([
				{
					productId: "stove",
					barcode: "bc-stove",
					productName: "Cocina",
					brandName: "Mabe",
					unitsSold: 9,
					revenue: "4000.00",
				},
				{
					productId: "fridge",
					barcode: "bc-fridge",
					productName: "Refrigeradora",
					brandName: "Mabe",
					unitsSold: 5,
					revenue: "2250.50",
				},
			]);
		});

		it('BR-RPT-01: "bottom" includes active products with 0 sales, fewest first', async () => {
			prisma.product.findMany.mockResolvedValue([
				product("fridge", "Refrigeradora"),
				product("stove", "Cocina"),
				product("blender", "Licuadora"),
				product("fan", "Abanico"),
			]);

			const { data } = await service.productMovement({
				...PERIOD,
				order: "bottom",
			});

			expect(prisma.product.findMany.mock.calls[0][0].where).toEqual({
				OR: [{ status: true }, { id: { in: ["fridge", "stove"] } }],
			});
			expect(data.map((r) => [r.productName, r.unitsSold, r.revenue])).toEqual([
				["Abanico", 0, "0.00"],
				["Licuadora", 0, "0.00"],
				["Refrigeradora", 5, "2250.50"],
				["Cocina", 9, "4000.00"],
			]);
		});

		it("BR-RPT-01: returns at most `limit` rows (20 by default)", async () => {
			prisma.product.findMany.mockResolvedValue(
				Array.from({ length: 30 }, (_, i) => product(`p${i}`, `P ${i}`)),
			);

			const byDefault = await service.productMovement({
				...PERIOD,
				order: "bottom",
			});
			const limited = await service.productMovement({
				...PERIOD,
				order: "bottom",
				limit: 3,
			});

			expect(byDefault.data).toHaveLength(20);
			expect(limited.data).toHaveLength(3);
		});

		it('BR-RPT-01: limit above 100 and limit "all" return every active product, same order', async () => {
			prisma.saleItem.groupBy.mockResolvedValue([]);
			prisma.product.findMany.mockResolvedValue(
				Array.from({ length: 1500 }, (_, i) =>
					product(`p${i}`, `P ${String(i).padStart(4, "0")}`),
				),
			);

			const some = await service.productMovement({
				...PERIOD,
				order: "bottom",
				limit: 150,
			});
			const all = await service.productMovement({
				...PERIOD,
				order: "bottom",
				limit: "all",
			});

			expect(some.data).toHaveLength(150);
			expect(all.data).toHaveLength(1500);
			expect(all.data.slice(0, 150)).toEqual(some.data);
			expect(all.data.at(-1)?.productName).toBe("P 1499");
		});

		it("returns data: [] when nothing sold and no product qualifies", async () => {
			prisma.saleItem.groupBy.mockResolvedValue([]);
			prisma.product.findMany.mockResolvedValue([]);

			await expect(service.productMovement(PERIOD)).resolves.toEqual({
				data: [],
			});
		});
	});

	describe("salesBySeller (BR-RPT-02)", () => {
		it("BR-RPT-02: per seller, sales count, subtotal, discounts and total, highest total first", async () => {
			prisma.sale.groupBy.mockResolvedValue([
				{
					sellerId: "ana",
					_count: { _all: 2 },
					_sum: {
						subtotal: D("1000"),
						discountTotal: D("50"),
						total: D("950"),
					},
				},
				{
					sellerId: "luis",
					_count: { _all: 3 },
					_sum: {
						subtotal: D("3000.10"),
						discountTotal: D("0"),
						total: D("3000.10"),
					},
				},
			]);
			prisma.user.findMany.mockResolvedValue([
				{ id: "ana", fullName: "Ana López" },
				{ id: "luis", fullName: "Luis Pérez" },
			]);

			const { data } = await service.salesBySeller(PERIOD);

			const { where } = prisma.sale.groupBy.mock.calls[0][0];
			expect(where).toEqual({
				status: { in: [SaleStatus.CONFIRMED, SaleStatus.INVOICED] },
				confirmedAt: PERIOD_RANGE,
			});
			expect(data).toEqual([
				{
					sellerId: "luis",
					sellerName: "Luis Pérez",
					salesCount: 3,
					subtotal: "3000.10",
					discountTotal: "0.00",
					total: "3000.10",
				},
				{
					sellerId: "ana",
					sellerName: "Ana López",
					salesCount: 2,
					subtotal: "1000.00",
					discountTotal: "50.00",
					total: "950.00",
				},
			]);
		});
	});

	describe("roiByEntry (BR-RPT-03)", () => {
		const atNoon = (day: string) => new Date(`${day}T12:00:00-06:00`);

		function entryRow(
			id: string,
			day: string,
			items: [productId: string, quantity: number, unitCost: number][],
		) {
			return {
				id,
				entryDate: atNoon(day),
				supplier: { name: "Distribuidora Sur" },
				items: items.map(([productId, quantity, unitCost]) => ({
					productId,
					quantity,
					unitCost: D(unitCost),
					product: {
						name: productId === "fridge" ? "Refrigeradora" : "Licuadora",
					},
				})),
			};
		}

		function saleLine(quantity: number, unitPrice: number, day: string) {
			return {
				productId: "fridge",
				quantity,
				unitPrice: D(unitPrice),
				unitDiscount: D(0),
				sale: { confirmedAt: atNoon(day) },
			};
		}

		it("BR-RPT-03: an entry in the period is consumed after earlier entries of the same product", async () => {
			prisma.inventoryEntryItem.findMany.mockResolvedValue([
				{ productId: "fridge" },
			]);
			prisma.inventoryEntry.findMany.mockResolvedValue([
				// Before the period: consumed first, not reported.
				entryRow("feb", "2026-02-20", [["fridge", 5, 100]]),
				entryRow("mar", "2026-03-05", [["fridge", 5, 100]]),
			]);
			prisma.saleItem.findMany.mockResolvedValue([
				saleLine(7, 150, "2026-03-10"),
			]);

			const { data } = await service.roiByEntry(PERIOD);

			expect(data).toEqual([
				{
					entryId: "mar",
					entryDate: atNoon("2026-03-05"),
					supplierName: "Distribuidora Sur",
					productNames: ["Refrigeradora"],
					invested: "500.00",
					recovered: "300.00",
					recoveredPercent: "60.00",
					recoveredAt: null,
					daysToRecover: null,
				},
			]);
		});

		it("BR-RPT-03: the period filters entries by entryDate; FIFO reads counted sales at any date", async () => {
			prisma.inventoryEntryItem.findMany.mockResolvedValue([
				{ productId: "fridge" },
			]);
			prisma.inventoryEntry.findMany.mockResolvedValue([]);

			await service.roiByEntry(PERIOD);

			expect(prisma.inventoryEntryItem.findMany.mock.calls[0][0].where).toEqual(
				{ entry: { entryDate: PERIOD_RANGE } },
			);
			expect(prisma.inventoryEntry.findMany.mock.calls[0][0].where).toEqual({
				entryDate: { lte: PERIOD_RANGE.lte },
				items: { some: { productId: { in: ["fridge"] } } },
			});
			expect(prisma.saleItem.findMany.mock.calls[0][0].where).toEqual({
				productId: { in: ["fridge"] },
				sale: { status: { in: [SaleStatus.CONFIRMED, SaleStatus.INVOICED] } },
			});
		});

		it("BR-RPT-03: with productId, reports only that product's lines of each entry", async () => {
			prisma.inventoryEntry.findMany.mockResolvedValue([
				entryRow("mar", "2026-03-05", [["fridge", 2, 100]]),
			]);
			prisma.saleItem.findMany.mockResolvedValue([
				saleLine(2, 100, "2026-03-08"),
			]);

			const { data } = await service.roiByEntry({
				...PERIOD,
				productId: "fridge",
			});

			expect(prisma.inventoryEntryItem.findMany).not.toHaveBeenCalled();
			expect(
				prisma.inventoryEntry.findMany.mock.calls[0][0].select.items.where,
			).toEqual({ productId: { in: ["fridge"] } });
			expect(data[0]).toMatchObject({
				invested: "200.00",
				recovered: "200.00",
				recoveredPercent: "100.00",
				recoveredAt: atNoon("2026-03-08"),
				daysToRecover: 3,
			});
		});

		it("BR-RPT-03: newest entry first", async () => {
			prisma.inventoryEntryItem.findMany.mockResolvedValue([
				{ productId: "fridge" },
			]);
			prisma.inventoryEntry.findMany.mockResolvedValue([
				entryRow("a", "2026-03-02", [["fridge", 1, 100]]),
				entryRow("b", "2026-03-09", [["fridge", 1, 100]]),
			]);

			const { data } = await service.roiByEntry(PERIOD);

			expect(data.map((r) => r.entryId)).toEqual(["b", "a"]);
		});

		it("returns data: [] when no entry falls in the period", async () => {
			prisma.inventoryEntryItem.findMany.mockResolvedValue([]);

			await expect(service.roiByEntry(PERIOD)).resolves.toEqual({ data: [] });
			expect(prisma.inventoryEntry.findMany).not.toHaveBeenCalled();
		});
	});
});
