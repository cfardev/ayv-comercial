import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { BadRequestException, NotFoundException } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	MovementType,
	Prisma,
	UserRole,
} from "../../../generated/prisma/client.js";
import { PrismaService } from "../../common/prisma/prisma.service.js";
import type { CreateInventoryEntryDto } from "./dto/create-inventory-entry.dto.js";
import { InventoryEntriesService } from "./inventory-entries.service.js";

/** Writes inside `$transaction` go to `tx`; anything written on the root client would escape a rollback. */
function makeClient() {
	return {
		supplier: { findUnique: vi.fn() },
		warehouse: { findUnique: vi.fn() },
		product: { findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
		stock: { upsert: vi.fn() },
		inventoryEntry: {
			create: vi.fn(),
			findMany: vi.fn(),
			findUnique: vi.fn(),
			count: vi.fn(),
		},
		inventoryEntryItem: { findMany: vi.fn() },
		inventoryMovement: { create: vi.fn() },
	};
}

type Client = ReturnType<typeof makeClient>;

const WRITES = (c: Client) => [
	c.inventoryEntry.create,
	c.stock.upsert,
	c.inventoryMovement.create,
	c.product.update,
];

function entryRow(overrides: Record<string, unknown> = {}) {
	return {
		id: "entry-1",
		supplierId: "supplier-1",
		warehouseId: "warehouse-1",
		entryDate: new Date("2026-12-03T18:00:00Z"),
		notes: null,
		createdById: "user-1",
		createdAt: new Date("2026-12-03T18:05:00Z"),
		supplier: { name: "Distribuidora Central" },
		warehouse: { name: "Bodega 1" },
		createdBy: { fullName: "Tatiana Urbina" },
		items: [
			{
				id: "item-1",
				entryId: "entry-1",
				productId: "prod-1",
				quantity: 3,
				unitCost: new Prisma.Decimal("250.5"),
				product: { name: "Refrigeradora 10 pies", barcode: "7501" },
			},
			{
				id: "item-2",
				entryId: "entry-1",
				productId: "prod-2",
				quantity: 2,
				unitCost: new Prisma.Decimal("100"),
				product: { name: "Licuadora", barcode: "7502" },
			},
		],
		...overrides,
	};
}

const twoLineDto: CreateInventoryEntryDto = {
	supplierId: "supplier-1",
	warehouseId: "warehouse-1",
	entryDate: "2026-12-03T18:00:00.000Z",
	items: [
		{ productId: "prod-1", quantity: 3, unitCost: 250.5 },
		{ productId: "prod-2", quantity: 2, unitCost: 100 },
	],
};

const ACTIVE_PRODUCTS = [
	{ id: "prod-1", name: "Refrigeradora 10 pies", status: true },
	{ id: "prod-2", name: "Licuadora", status: true },
];

describe("InventoryEntriesService", () => {
	let service: InventoryEntriesService;
	let root: Client & { $transaction: ReturnType<typeof vi.fn> };
	let tx: Client;

	beforeEach(async () => {
		tx = makeClient();
		root = {
			...makeClient(),
			$transaction: vi.fn((fn: (client: Client) => unknown) => fn(tx)),
		};
		const moduleRef = await Test.createTestingModule({
			providers: [
				InventoryEntriesService,
				{ provide: PrismaService, useValue: root },
			],
		}).compile();
		service = moduleRef.get(InventoryEntriesService);

		tx.supplier.findUnique.mockResolvedValue({ status: true });
		tx.warehouse.findUnique.mockResolvedValue({ id: "warehouse-1" });
		tx.product.findMany.mockResolvedValue(ACTIVE_PRODUCTS);
		tx.inventoryEntry.create.mockResolvedValue({ id: "entry-1" });
		root.inventoryEntry.findUnique.mockResolvedValue(entryRow());
	});

	describe("create", () => {
		it("BR-INV-01/02/04: a 2-line entry raises the warehouse stock, writes 2 ENTRY movements with previous/new and updates Product.cost", async () => {
			// prod-1 already had 5 units in the warehouse; prod-2 had no Stock row.
			tx.stock.upsert
				.mockResolvedValueOnce({ quantity: 8 })
				.mockResolvedValueOnce({ quantity: 2 });

			await service.create(twoLineDto, "user-1", UserRole.ADMIN);

			expect(tx.stock.upsert).toHaveBeenCalledTimes(2);
			expect(tx.stock.upsert.mock.calls[0][0]).toMatchObject({
				where: {
					productId_warehouseId: {
						productId: "prod-1",
						warehouseId: "warehouse-1",
					},
				},
				update: { quantity: { increment: 3 } },
			});
			// BR-INV-05: a missing Stock row is created with the received quantity.
			expect(tx.stock.upsert.mock.calls[1][0]).toMatchObject({
				create: {
					productId: "prod-2",
					warehouseId: "warehouse-1",
					quantity: 2,
				},
				update: { quantity: { increment: 2 } },
			});

			const movements = tx.inventoryMovement.create.mock.calls.map(
				([arg]) => arg.data,
			);
			expect(movements).toEqual([
				expect.objectContaining({
					productId: "prod-1",
					warehouseId: "warehouse-1",
					type: MovementType.ENTRY,
					quantity: 3,
					previousQuantity: 5,
					newQuantity: 8,
					referenceType: "INVENTORY_ENTRY",
					referenceId: "entry-1",
					userId: "user-1",
				}),
				expect.objectContaining({
					productId: "prod-2",
					type: MovementType.ENTRY,
					quantity: 2,
					previousQuantity: 0,
					newQuantity: 2,
				}),
			]);

			const costs = tx.product.update.mock.calls.map(([arg]) => [
				arg.where.id,
				arg.data.cost.toFixed(2),
			]);
			expect(costs).toEqual([
				["prod-1", "250.50"],
				["prod-2", "100.00"],
			]);

			const entryData = tx.inventoryEntry.create.mock.calls[0][0].data;
			expect(entryData).toMatchObject({
				supplierId: "supplier-1",
				warehouseId: "warehouse-1",
				createdById: "user-1",
				entryDate: new Date("2026-12-03T18:00:00.000Z"),
			});
			expect(entryData.items.create).toHaveLength(2);

			for (const write of WRITES(root)) {
				expect(write).not.toHaveBeenCalled();
			}
		});

		it("BR-INV-05: an inactive product rejects the whole entry and nothing is saved", async () => {
			tx.product.findMany.mockResolvedValue([
				ACTIVE_PRODUCTS[0],
				{ ...ACTIVE_PRODUCTS[1], status: false },
			]);

			await expect(
				service.create(twoLineDto, "user-1", UserRole.ADMIN),
			).rejects.toThrow('El producto "Licuadora" está inactivo');

			for (const write of [...WRITES(tx), ...WRITES(root)]) {
				expect(write).not.toHaveBeenCalled();
			}
		});

		it("RNF-6: a failure on the second line aborts the transaction, with no write outside it", async () => {
			tx.stock.upsert
				.mockResolvedValueOnce({ quantity: 8 })
				.mockRejectedValueOnce(new Error("connection lost"));

			await expect(
				service.create(twoLineDto, "user-1", UserRole.ADMIN),
			).rejects.toThrow("connection lost");

			// The error leaves `$transaction`, so Prisma rolls back the writes made on `tx`.
			expect(root.$transaction).toHaveBeenCalledTimes(1);
			for (const write of WRITES(root)) {
				expect(write).not.toHaveBeenCalled();
			}
		});

		it("BR-INV-05: an inactive supplier is rejected", async () => {
			tx.supplier.findUnique.mockResolvedValue({ status: false });

			await expect(
				service.create(twoLineDto, "user-1", UserRole.ADMIN),
			).rejects.toBeInstanceOf(BadRequestException);
			expect(tx.inventoryEntry.create).not.toHaveBeenCalled();
		});

		it("BR-INV-05: an unknown warehouse or product gives 404", async () => {
			tx.warehouse.findUnique.mockResolvedValueOnce(null);
			await expect(
				service.create(twoLineDto, "user-1", UserRole.ADMIN),
			).rejects.toBeInstanceOf(NotFoundException);

			tx.product.findMany.mockResolvedValueOnce([ACTIVE_PRODUCTS[0]]);
			await expect(
				service.create(twoLineDto, "user-1", UserRole.ADMIN),
			).rejects.toBeInstanceOf(NotFoundException);
			expect(tx.inventoryEntry.create).not.toHaveBeenCalled();
		});

		it("rejects the same product in two lines", async () => {
			await expect(
				service.create(
					{
						...twoLineDto,
						items: [
							{ productId: "prod-1", quantity: 1, unitCost: 10 },
							{ productId: "prod-1", quantity: 2, unitCost: 12 },
						],
					},
					"user-1",
					UserRole.ADMIN,
				),
			).rejects.toBeInstanceOf(BadRequestException);
			expect(root.$transaction).not.toHaveBeenCalled();
		});
	});

	describe("cost confidentiality (RNF-5, S-06)", () => {
		beforeEach(() => {
			root.inventoryEntry.findMany.mockResolvedValue([entryRow()]);
			root.inventoryEntry.count.mockResolvedValue(1);
			tx.stock.upsert.mockResolvedValue({ quantity: 3 });
		});

		it("the response for INVENTORY contains no unitCost nor cost totals", async () => {
			const created = await service.create(
				twoLineDto,
				"user-1",
				UserRole.INVENTORY,
			);
			const detail = await service.findOne("entry-1", UserRole.INVENTORY);
			const list = await service.findAll({}, UserRole.INVENTORY);

			for (const entry of [created, detail, list.data[0]]) {
				expect(entry).not.toHaveProperty("totalCost");
				expect(JSON.stringify(entry)).not.toContain("unitCost");
				expect(JSON.stringify(entry)).not.toContain("250.5");
			}
			expect(detail.items[0]).toEqual({
				id: "item-1",
				productId: "prod-1",
				productName: "Refrigeradora 10 pies",
				productBarcode: "7501",
				quantity: 3,
			});
			expect(list.data[0]).toMatchObject({ itemCount: 2, totalQuantity: 5 });
		});

		it("ADMIN gets unitCost and the cost total with 2 decimals", async () => {
			const detail = await service.findOne("entry-1", UserRole.ADMIN);
			const list = await service.findAll({}, UserRole.ADMIN);

			expect(detail.items.map((item) => item.unitCost)).toEqual([
				"250.50",
				"100.00",
			]);
			// 3 × 250.50 + 2 × 100.00
			expect(detail.totalCost).toBe("951.50");
			expect(list.data[0].totalCost).toBe("951.50");
			expect(list.data[0]).not.toHaveProperty("items");
		});
	});

	describe("findAll", () => {
		it("filters by supplier, warehouse, product and date range in Nicaragua days (D-16)", async () => {
			root.inventoryEntry.findMany.mockResolvedValue([]);
			root.inventoryEntry.count.mockResolvedValue(0);

			const result = await service.findAll(
				{
					supplierId: "supplier-1",
					warehouseId: "warehouse-2",
					productId: "prod-1",
					fromDate: "2026-12-01",
					toDate: "2026-12-03",
				},
				UserRole.ADMIN,
			);

			const { where, take } = root.inventoryEntry.findMany.mock.calls[0][0];
			expect(where).toMatchObject({
				supplierId: "supplier-1",
				warehouseId: "warehouse-2",
				items: { some: { productId: "prod-1" } },
			});
			// Same result whatever the server time zone.
			expect(where.entryDate).toEqual({
				gte: new Date("2026-12-01T06:00:00.000Z"),
				lte: new Date("2026-12-04T05:59:59.999Z"),
			});
			expect(take).toBe(10);
			expect(result).toMatchObject({ total: 0, page: 1, limit: 10 });
		});

		it("unknown entry id gives 404", async () => {
			root.inventoryEntry.findUnique.mockResolvedValue(null);
			await expect(
				service.findOne("missing", UserRole.ADMIN),
			).rejects.toBeInstanceOf(NotFoundException);
		});
	});

	describe("findCostHistory (BR-INV-04)", () => {
		it("lists date, supplier, warehouse, quantity and unit cost of each purchase", async () => {
			root.product.findUnique.mockResolvedValue({ id: "prod-1" });
			root.inventoryEntryItem.findMany.mockResolvedValue([
				{
					quantity: 3,
					unitCost: new Prisma.Decimal("250.5"),
					entry: {
						id: "entry-1",
						entryDate: new Date("2026-12-03T18:00:00Z"),
						supplier: { name: "Distribuidora Central" },
						warehouse: { name: "Bodega 1" },
					},
				},
			]);

			await expect(service.findCostHistory("prod-1")).resolves.toEqual([
				{
					entryId: "entry-1",
					entryDate: new Date("2026-12-03T18:00:00Z"),
					supplierName: "Distribuidora Central",
					warehouseName: "Bodega 1",
					quantity: 3,
					unitCost: "250.50",
				},
			]);
		});

		it("a product without entries gives an empty list", async () => {
			root.product.findUnique.mockResolvedValue({ id: "prod-1" });
			root.inventoryEntryItem.findMany.mockResolvedValue([]);
			await expect(service.findCostHistory("prod-1")).resolves.toEqual([]);
		});

		it("an unknown product gives 404", async () => {
			root.product.findUnique.mockResolvedValue(null);
			await expect(service.findCostHistory("missing")).rejects.toBeInstanceOf(
				NotFoundException,
			);
		});
	});
});

describe("BR-INV-01: only entries and sales change Stock", () => {
	const srcDir = join(dirname(fileURLToPath(import.meta.url)), "../..");
	const ALLOWED = ["modules/inventory-entries/", "modules/sales/"];
	// A write call on the Stock model, or raw SQL that writes the stocks table.
	const STOCK_WRITE =
		/\.stock\s*\.\s*(update|updateMany|updateManyAndReturn|upsert|create|createMany|createManyAndReturn|delete|deleteMany)\b|(UPDATE|INSERT INTO|DELETE FROM)\s+"?stocks\b/i;

	function sourceFiles(dir: string): string[] {
		return readdirSync(dir).flatMap((name) => {
			const path = join(dir, name);
			if (statSync(path).isDirectory()) return sourceFiles(path);
			return path.endsWith(".ts") && !path.endsWith(".spec.ts") ? [path] : [];
		});
	}

	it("no other API source file writes the Stock table", () => {
		const offenders = sourceFiles(srcDir)
			.map((path) => relative(srcDir, path).replaceAll("\\", "/"))
			.filter((path) => !ALLOWED.some((dir) => path.startsWith(dir)))
			.filter((path) =>
				STOCK_WRITE.test(readFileSync(join(srcDir, path), "utf8")),
			);
		expect(offenders).toEqual([]);
	});

	it("the scan detects a stock write", () => {
		expect(STOCK_WRITE.test("await tx.stock.update({ where })")).toBe(true);
		expect(STOCK_WRITE.test("tx.stock.updateManyAndReturn({ where })")).toBe(
			true,
		);
		expect(STOCK_WRITE.test('UPDATE "stocks" SET quantity = 0')).toBe(true);
		expect(STOCK_WRITE.test("this.prisma.stock.aggregate({})")).toBe(false);
	});
});
