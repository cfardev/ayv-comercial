import {
	BadRequestException,
	ConflictException,
	NotFoundException,
} from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma, UserRole } from "../../../generated/prisma/client.js";
import { PrismaService } from "../../common/prisma/prisma.service.js";
import type { CreateProductDto } from "./dto/create-product.dto.js";
import { ProductsService } from "./products.service.js";

const WAREHOUSES = [
	{ id: "warehouse-1", name: "Bodega 1" },
	{ id: "warehouse-2", name: "Bodega 2" },
];

function makePrismaMock() {
	const prisma = {
		product: {
			findMany: vi.fn(),
			findUnique: vi.fn(),
			findFirst: vi.fn(),
			count: vi.fn(),
			create: vi.fn(),
			update: vi.fn(),
		},
		warehouse: { findMany: vi.fn() },
		brand: { findUnique: vi.fn() },
		stock: { aggregate: vi.fn() },
		sale: { count: vi.fn() },
		priceHistory: { create: vi.fn() },
		userAuditLog: { create: vi.fn() },
		$transaction: vi.fn(),
	};
	prisma.$transaction.mockImplementation((fn: (tx: typeof prisma) => unknown) =>
		fn(prisma),
	);
	return prisma;
}

/** Product row as Prisma returns it with the service's include; stock only in warehouse 1. */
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
		images: [],
		stocks: [{ warehouseId: "warehouse-1", quantity: 4 }],
		...overrides,
	};
}

const createDto: CreateProductDto = {
	barcode: "7501234567890",
	name: "Refrigeradora 10 pies",
	cost: 300,
	price: 450,
	warrantyMonths: 12,
	brandMode: "existing",
	brandId: "brand-1",
	images: [{ url: "https://example.com/a.png" }],
};

describe("ProductsService", () => {
	let service: ProductsService;
	let prisma: ReturnType<typeof makePrismaMock>;

	beforeEach(async () => {
		prisma = makePrismaMock();
		const moduleRef = await Test.createTestingModule({
			providers: [
				ProductsService,
				{ provide: PrismaService, useValue: prisma },
			],
		}).compile();
		service = moduleRef.get(ProductsService);
		prisma.warehouse.findMany.mockResolvedValue(WAREHOUSES);
	});

	describe("cost confidentiality (RNF-5)", () => {
		beforeEach(() => {
			prisma.product.findMany.mockResolvedValue([productRow()]);
			prisma.product.count.mockResolvedValue(1);
			prisma.product.findUnique.mockResolvedValue(productRow());
		});

		it.each([
			UserRole.INVENTORY,
			UserRole.SELLER,
		])("list and detail for %s do not contain cost", async (role) => {
			const list = await service.findAll({}, role);
			const detail = await service.findOne("prod-1", role);

			expect(list.data[0]).not.toHaveProperty("cost");
			expect(detail).not.toHaveProperty("cost");
			expect(detail.price).toBe("450.50");
		});

		it("list and detail for ADMIN contain cost", async () => {
			const list = await service.findAll({}, UserRole.ADMIN);
			const detail = await service.findOne("prod-1", UserRole.ADMIN);

			expect(list.data[0].cost).toBe("300.00");
			expect(detail.cost).toBe("300.00");
		});

		it("INVENTORY does not get cost back after creating a product (S-06)", async () => {
			prisma.product.findFirst.mockResolvedValue(null);
			prisma.brand.findUnique.mockResolvedValue({
				id: "brand-1",
				status: true,
			});
			prisma.product.create.mockResolvedValue({ id: "prod-1" });

			const created = await service.create(
				createDto,
				"user-1",
				UserRole.INVENTORY,
			);

			expect(created).not.toHaveProperty("cost");
		});
	});

	describe("findAll", () => {
		it("returns stock per warehouse, 0 where there is no Stock row, and the total", async () => {
			prisma.product.findMany.mockResolvedValue([productRow()]);
			prisma.product.count.mockResolvedValue(1);

			const { data } = await service.findAll({}, UserRole.SELLER);

			expect(data[0].stocks).toEqual([
				{ warehouseId: "warehouse-1", warehouseName: "Bodega 1", quantity: 4 },
				{ warehouseId: "warehouse-2", warehouseName: "Bodega 2", quantity: 0 },
			]);
			expect(data[0].stockTotal).toBe(4);
		});

		it("searches by name, barcode or brand and lists only active products by default", async () => {
			prisma.product.findMany.mockResolvedValue([]);
			prisma.product.count.mockResolvedValue(0);

			await service.findAll({ search: "mabe" }, UserRole.ADMIN);

			const where = prisma.product.findMany.mock.calls[0][0].where;
			const contains = { contains: "mabe", mode: "insensitive" };
			expect(where.OR).toEqual([
				{ name: contains },
				{ barcode: contains },
				{ brand: { name: contains } },
			]);
			expect(where.status).toBe(true);
		});

		it("status ALL lists active and inactive products", async () => {
			prisma.product.findMany.mockResolvedValue([]);
			prisma.product.count.mockResolvedValue(0);

			await service.findAll({ status: "ALL" }, UserRole.ADMIN);

			expect(prisma.product.findMany.mock.calls[0][0].where).not.toHaveProperty(
				"status",
			);
		});
	});

	describe("create", () => {
		it("BR-INV-06: duplicate barcode → 409 'Ya existe un producto con ese código de barras'", async () => {
			prisma.product.findFirst.mockResolvedValue(productRow());

			const result = service.create(createDto, "user-1", UserRole.ADMIN);

			await expect(result).rejects.toBeInstanceOf(ConflictException);
			await expect(result).rejects.toThrow(
				"Ya existe un producto con ese código de barras",
			);
			expect(prisma.product.create).not.toHaveBeenCalled();
		});

		it("BR-INV-06: a new product starts with 0 units in every warehouse", async () => {
			prisma.product.findFirst.mockResolvedValue(null);
			prisma.brand.findUnique.mockResolvedValue({
				id: "brand-1",
				status: true,
			});
			prisma.product.create.mockResolvedValue({ id: "prod-1" });
			prisma.product.findUnique.mockResolvedValue(productRow({ stocks: [] }));

			const created = await service.create(createDto, "user-1", UserRole.ADMIN);

			expect(prisma.product.create.mock.calls[0][0].data.stocks).toEqual({
				create: [
					{ warehouseId: "warehouse-1", quantity: 0 },
					{ warehouseId: "warehouse-2", quantity: 0 },
				],
			});
			expect(created.stockTotal).toBe(0);
		});

		it("accepts a price below cost (only a warning in the form)", async () => {
			prisma.product.findFirst.mockResolvedValue(null);
			prisma.brand.findUnique.mockResolvedValue({
				id: "brand-1",
				status: true,
			});
			prisma.product.create.mockResolvedValue({ id: "prod-1" });
			prisma.product.findUnique.mockResolvedValue(productRow());

			await service.create(
				{ ...createDto, cost: 500, price: 450 },
				"user-1",
				UserRole.ADMIN,
			);

			expect(prisma.product.create).toHaveBeenCalledOnce();
		});
	});

	describe("updatePricing", () => {
		beforeEach(() => {
			prisma.product.findUnique.mockResolvedValue(productRow());
			prisma.product.update.mockImplementation(({ data }) => ({
				id: "prod-1",
				cost: data.cost,
				price: data.price,
			}));
			prisma.priceHistory.create.mockImplementation(({ data }) => ({
				id: "ph-1",
				createdAt: new Date(),
				...data,
			}));
		});

		it("changing the price creates a PriceHistory record", async () => {
			const result = await service.updatePricing(
				"prod-1",
				{ salePrice: 500 },
				"admin-1",
			);

			expect(prisma.priceHistory.create).toHaveBeenCalledOnce();
			expect(result.priceHistory).toMatchObject({
				productId: "prod-1",
				previousCost: "300.00",
				newCost: "300.00",
				previousSalePrice: "450.50",
				newSalePrice: "500.00",
				changedBy: "admin-1",
			});
			expect(result.product).toEqual({
				id: "prod-1",
				cost: "300.00",
				price: "500.00",
			});
		});

		it("rejects a request that changes neither price nor cost", async () => {
			await expect(
				service.updatePricing("prod-1", { cost: 300 }, "admin-1"),
			).rejects.toBeInstanceOf(BadRequestException);
			expect(prisma.priceHistory.create).not.toHaveBeenCalled();
		});
	});

	describe("getDeactivationInfo", () => {
		it("reports stock and pending sales of the product", async () => {
			prisma.product.findUnique.mockResolvedValue({
				name: "Refrigeradora 10 pies",
				status: true,
			});
			prisma.stock.aggregate.mockResolvedValue({ _sum: { quantity: 7 } });
			prisma.sale.count.mockResolvedValue(2);

			const info = await service.getDeactivationInfo("prod-1");

			expect(info).toEqual({
				productName: "Refrigeradora 10 pies",
				stockTotal: 7,
				pendingSalesCount: 2,
			});
			expect(prisma.sale.count.mock.calls[0][0].where.status).toEqual({
				in: ["IN_PROGRESS", "PENDING_AUTHORIZATION"],
			});
		});
	});

	describe("updateThreshold", () => {
		it("saves the threshold and returns the product", async () => {
			prisma.product.findUnique
				.mockResolvedValueOnce({ status: true })
				.mockResolvedValueOnce(productRow({ lowStockThreshold: 5 }));

			const result = await service.updateThreshold("prod-1", 5, UserRole.ADMIN);

			expect(prisma.product.update).toHaveBeenCalledWith({
				where: { id: "prod-1" },
				data: { lowStockThreshold: 5 },
			});
			expect(result.lowStockThreshold).toBe(5);
		});

		it("a missing product → 404", async () => {
			prisma.product.findUnique.mockResolvedValue(null);

			await expect(
				service.updateThreshold("nope", 5, UserRole.ADMIN),
			).rejects.toBeInstanceOf(NotFoundException);
			expect(prisma.product.update).not.toHaveBeenCalled();
		});
	});
});
