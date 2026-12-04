import { Test, type TestingModule } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PrismaService } from "../../common/prisma/prisma.service.js";
import { InventoryMovementsService } from "./inventory-movements.service.js";

function makePrismaMock() {
	return {
		inventoryMovement: {
			findMany: vi.fn().mockResolvedValue([]),
			count: vi.fn().mockResolvedValue(0),
		},
		user: { findMany: vi.fn().mockResolvedValue([]) },
		userAuditLog: { create: vi.fn().mockResolvedValue({}) },
	};
}

const actorId = "user-1";

/** Rows as T-010 (entry) and T-011 (sale confirmation) write them. */
const entryRow = {
	id: "mov-1",
	productId: "prod-1",
	warehouseId: "warehouse-1",
	type: "ENTRY" as const,
	quantity: 3,
	previousQuantity: 5,
	newQuantity: 8,
	referenceType: "INVENTORY_ENTRY",
	referenceId: "entry-1",
	userId: "user-inv",
	createdAt: new Date("2026-12-03T16:00:00Z"),
	product: { barcode: "7501000000011", name: "Licuadora" },
	warehouse: { name: "Bodega 1" },
	user: { fullName: "Encargado Inventario" },
};
const saleRow = {
	...entryRow,
	id: "mov-2",
	warehouseId: "warehouse-2",
	type: "EXIT" as const,
	quantity: 2,
	previousQuantity: 4,
	newQuantity: 2,
	referenceType: "SALE",
	referenceId: "sale-1",
	userId: "user-seller",
	createdAt: new Date("2026-12-03T17:00:00Z"),
	warehouse: { name: "Bodega 2" },
	user: { fullName: "Vendedor" },
};

describe("InventoryMovementsService", () => {
	let service: InventoryMovementsService;
	let prisma: ReturnType<typeof makePrismaMock>;

	beforeEach(async () => {
		prisma = makePrismaMock();
		const moduleRef: TestingModule = await Test.createTestingModule({
			providers: [
				InventoryMovementsService,
				{ provide: PrismaService, useValue: prisma },
			],
		}).compile();
		service = moduleRef.get(InventoryMovementsService);
	});

	function findManyArgs() {
		return prisma.inventoryMovement.findMany.mock.calls[0][0];
	}

	describe("findAll — rows", () => {
		it("BR-INV-02: an entry and a sale show up with their warehouse, previous → new and reference", async () => {
			prisma.inventoryMovement.findMany.mockResolvedValue([saleRow, entryRow]);
			prisma.inventoryMovement.count.mockResolvedValue(2);

			const result = await service.findAll({}, actorId);

			expect(result.data).toEqual([
				{
					id: "mov-2",
					productId: "prod-1",
					productCode: "7501000000011",
					productName: "Licuadora",
					warehouseId: "warehouse-2",
					warehouseName: "Bodega 2",
					type: "EXIT",
					quantity: 2,
					previousQuantity: 4,
					newQuantity: 2,
					referenceType: "SALE",
					referenceId: "sale-1",
					userId: "user-seller",
					userFullName: "Vendedor",
					createdAt: saleRow.createdAt,
				},
				{
					id: "mov-1",
					productId: "prod-1",
					productCode: "7501000000011",
					productName: "Licuadora",
					warehouseId: "warehouse-1",
					warehouseName: "Bodega 1",
					type: "ENTRY",
					quantity: 3,
					previousQuantity: 5,
					newQuantity: 8,
					referenceType: "INVENTORY_ENTRY",
					referenceId: "entry-1",
					userId: "user-inv",
					userFullName: "Encargado Inventario",
					createdAt: entryRow.createdAt,
				},
			]);
			expect(result).toMatchObject({ total: 2, page: 1, totalPages: 1 });
		});

		it("paginates with 10 per page by default and at most 100", async () => {
			await service.findAll({ page: 3 }, actorId);
			expect(findManyArgs()).toMatchObject({ skip: 20, take: 10 });

			prisma.inventoryMovement.findMany.mockClear();
			await service.findAll({ limit: 500 }, actorId);
			expect(findManyArgs()).toMatchObject({ skip: 0, take: 100 });
		});

		it("sorts by date, newest first, unless another valid column is asked", async () => {
			await service.findAll({}, actorId);
			expect(findManyArgs().orderBy).toEqual({ createdAt: "desc" });

			prisma.inventoryMovement.findMany.mockClear();
			await service.findAll(
				{ sortBy: "productName", sortOrder: "asc" },
				actorId,
			);
			expect(findManyArgs().orderBy).toEqual({ product: { name: "asc" } });

			prisma.inventoryMovement.findMany.mockClear();
			await service.findAll({ sortBy: "reason" }, actorId);
			expect(findManyArgs().orderBy).toEqual({ createdAt: "desc" });
		});
	});

	describe("findAll — filters", () => {
		it("filters by product, warehouse, type and user", async () => {
			await service.findAll(
				{
					productId: "prod-1",
					warehouseId: "warehouse-2",
					movementType: "EXIT",
					createdBy: "user-seller",
				},
				actorId,
			);

			expect(findManyArgs().where).toEqual({
				productId: "prod-1",
				warehouseId: "warehouse-2",
				type: "EXIT",
				userId: "user-seller",
				product: { status: true },
			});
			expect(prisma.inventoryMovement.count).toHaveBeenCalledWith({
				where: findManyArgs().where,
			});
		});

		it("D-16: dates are whole days in Nicaragua time, the end day included", async () => {
			await service.findAll(
				{ startDate: "2026-12-01", endDate: "2026-12-03" },
				actorId,
			);

			const { createdAt } = findManyArgs().where;
			expect(createdAt.gte.toISOString()).toBe("2026-12-01T06:00:00.000Z");
			expect(createdAt.lte.toISOString()).toBe("2026-12-04T05:59:59.999Z");
			// A sale at 23:30 local time on the end day stays inside.
			const lateSale = new Date("2026-12-03T23:30:00-06:00");
			expect(lateSale <= createdAt.lte).toBe(true);
		});

		it("D-16: only one bound leaves the other open", async () => {
			await service.findAll({ endDate: "2026-12-03" }, actorId);
			expect(findManyArgs().where.createdAt.gte).toBeUndefined();
		});

		it("shows only active products unless includeInactiveProducts is true", async () => {
			await service.findAll({ includeInactiveProducts: false }, actorId);
			expect(findManyArgs().where).toEqual({ product: { status: true } });

			prisma.inventoryMovement.findMany.mockClear();
			await service.findAll({ includeInactiveProducts: true }, actorId);
			expect(findManyArgs().where).toEqual({});
		});
	});

	it("audits each listing with INVENTORY_MOVEMENTS_LIST and its filters", async () => {
		await service.findAll({ warehouseId: "warehouse-1" }, actorId);

		expect(prisma.userAuditLog.create).toHaveBeenCalledWith({
			data: expect.objectContaining({
				userId: actorId,
				actorId,
				action: "INVENTORY_MOVEMENTS_LIST",
				details: expect.objectContaining({
					filters: expect.objectContaining({ warehouseId: "warehouse-1" }),
				}),
			}),
		});
	});

	it("findMovementUsers lists only users with movements, by name, without other fields", async () => {
		const users = [{ id: "user-inv", fullName: "Encargado Inventario" }];
		prisma.user.findMany.mockResolvedValue(users);

		await expect(service.findMovementUsers()).resolves.toBe(users);
		expect(prisma.user.findMany).toHaveBeenCalledWith({
			where: { inventoryMovements: { some: {} } },
			select: { id: true, fullName: true },
			orderBy: { fullName: "asc" },
		});
	});
});
