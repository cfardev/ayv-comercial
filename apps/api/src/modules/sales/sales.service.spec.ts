import {
	BadRequestException,
	ConflictException,
	NotFoundException,
} from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	MovementType,
	Prisma,
	SaleStatus,
	UserRole,
} from "../../../generated/prisma/client.js";
import { PrismaService } from "../../common/prisma/prisma.service.js";
import type { CreateSaleDto } from "./dto/create-sale.dto.js";
import type { SaleActor } from "./interfaces/sale-filters.interface.js";
import { SalesService } from "./sales.service.js";

/** Writes inside `$transaction` go to `tx`; anything written on the root client would escape a rollback. */
function makeClient() {
	return {
		customer: { findUnique: vi.fn() },
		product: { findMany: vi.fn(), findUnique: vi.fn() },
		warehouse: { findMany: vi.fn(), findUnique: vi.fn() },
		stock: { findMany: vi.fn(), updateManyAndReturn: vi.fn() },
		sale: {
			create: vi.fn(),
			updateMany: vi.fn(),
			findUnique: vi.fn(),
			findMany: vi.fn(),
			count: vi.fn(),
		},
		saleItem: { deleteMany: vi.fn(), createMany: vi.fn() },
		inventoryMovement: { create: vi.fn() },
	};
}

type Client = ReturnType<typeof makeClient>;

const WRITES = (c: Client) => [
	c.sale.create,
	c.sale.updateMany,
	c.saleItem.deleteMany,
	c.saleItem.createMany,
	c.stock.updateManyAndReturn,
	c.inventoryMovement.create,
];

const SELLER: SaleActor = { userId: "seller-1", role: UserRole.SELLER };
const OTHER_SELLER: SaleActor = { userId: "seller-2", role: UserRole.SELLER };
const ADMIN: SaleActor = { userId: "admin-1", role: UserRole.ADMIN };

const PRODUCTS = [
	{
		id: "prod-1",
		name: "Refrigeradora 10 pies",
		price: new Prisma.Decimal("15000"),
		warrantyMonths: 12,
		status: true,
	},
	{
		id: "prod-2",
		name: "Licuadora",
		price: new Prisma.Decimal("1200.50"),
		warrantyMonths: 6,
		status: true,
	},
];

const WAREHOUSES = [
	{ id: "warehouse-1", name: "Bodega 1" },
	{ id: "warehouse-2", name: "Bodega 2" },
];

/** prod-1: 5 in Bodega 2; prod-2: 1 in Bodega 1. */
const STOCKS = [
	{ productId: "prod-1", warehouseId: "warehouse-2", quantity: 5 },
	{ productId: "prod-2", warehouseId: "warehouse-1", quantity: 1 },
];

/** Needs no authorization: 2 units without discount, 1 unit with C$50 off. */
const normalSale: CreateSaleDto = {
	customerId: "customer-1",
	items: [
		{ productId: "prod-1", warehouseId: "warehouse-2", quantity: 2 },
		{
			productId: "prod-2",
			warehouseId: "warehouse-1",
			quantity: 1,
			unitDiscount: 50,
		},
	],
};

/** BR-SAL-03: C$150 off one unit needs authorization. */
const discountedSale: CreateSaleDto = {
	customerId: "customer-1",
	items: [
		{
			productId: "prod-1",
			warehouseId: "warehouse-2",
			quantity: 1,
			unitDiscount: 150,
		},
	],
};

function saleRow(overrides: Record<string, unknown> = {}) {
	return {
		id: "sale-1",
		customerId: "customer-1",
		sellerId: "seller-1",
		status: SaleStatus.CONFIRMED,
		subtotal: new Prisma.Decimal("31200.50"),
		discountTotal: new Prisma.Decimal("50"),
		total: new Prisma.Decimal("31150.50"),
		shippingAddress: null,
		authorizedById: null,
		authorizedAt: null,
		rejectionReason: null,
		confirmedAt: new Date("2026-12-03T18:00:00Z"),
		createdAt: new Date("2026-12-03T18:00:00Z"),
		updatedAt: new Date("2026-12-03T18:00:00Z"),
		customer: { name: "María López" },
		seller: { fullName: "Vendedor Uno" },
		authorizedBy: null,
		items: [
			{
				id: "item-1",
				saleId: "sale-1",
				productId: "prod-1",
				warehouseId: "warehouse-2",
				quantity: 3,
				unitPrice: new Prisma.Decimal("15000"),
				unitDiscount: new Prisma.Decimal("10"),
				subtotal: new Prisma.Decimal("44970"),
				warrantyMonths: 12,
				product: { name: "Refrigeradora 10 pies", barcode: "7501" },
				warehouse: { name: "Bodega 2" },
			},
		],
		...overrides,
	};
}

/** The status the transaction leaves the sale in: the last one written. */
function finalStatus(tx: Client): SaleStatus | undefined {
	const writes = [
		...tx.sale.create.mock.calls.map(([arg]) => arg.data),
		...tx.sale.updateMany.mock.calls.map(([arg]) => arg.data),
	];
	return writes.at(-1)?.status;
}

describe("SalesService", () => {
	let service: SalesService;
	let root: Client & { $transaction: ReturnType<typeof vi.fn> };
	let tx: Client;

	beforeEach(async () => {
		tx = makeClient();
		root = {
			...makeClient(),
			$transaction: vi.fn((fn: (client: Client) => unknown) => fn(tx)),
		};
		const moduleRef = await Test.createTestingModule({
			providers: [SalesService, { provide: PrismaService, useValue: root }],
		}).compile();
		service = moduleRef.get(SalesService);

		tx.customer.findUnique.mockResolvedValue({ isActive: true });
		tx.product.findMany.mockResolvedValue(PRODUCTS);
		tx.warehouse.findMany.mockResolvedValue(WAREHOUSES);
		tx.stock.findMany.mockResolvedValue(STOCKS);
		tx.sale.create.mockResolvedValue({ id: "sale-1" });
		tx.sale.updateMany.mockResolvedValue({ count: 1 });
		root.sale.findUnique.mockResolvedValue(saleRow());
	});

	describe("create", () => {
		it("BR-SAL-07 / BR-INV-02: a confirmed sale takes the stock from each line's warehouse and writes one EXIT movement per line", async () => {
			tx.stock.updateManyAndReturn
				.mockResolvedValueOnce([{ quantity: 3 }])
				.mockResolvedValueOnce([{ quantity: 0 }]);

			await service.create(normalSale, SELLER);

			expect(
				tx.stock.updateManyAndReturn.mock.calls.map(([arg]) => arg),
			).toEqual([
				expect.objectContaining({
					where: {
						productId: "prod-1",
						warehouseId: "warehouse-2",
						quantity: { gte: 2 },
					},
					data: { quantity: { decrement: 2 } },
				}),
				expect.objectContaining({
					where: {
						productId: "prod-2",
						warehouseId: "warehouse-1",
						quantity: { gte: 1 },
					},
					data: { quantity: { decrement: 1 } },
				}),
			]);
			expect(
				tx.inventoryMovement.create.mock.calls.map(([arg]) => arg.data),
			).toEqual([
				{
					productId: "prod-1",
					warehouseId: "warehouse-2",
					type: MovementType.EXIT,
					quantity: 2,
					previousQuantity: 5,
					newQuantity: 3,
					referenceType: "SALE",
					referenceId: "sale-1",
					userId: "seller-1",
				},
				expect.objectContaining({
					productId: "prod-2",
					warehouseId: "warehouse-1",
					type: MovementType.EXIT,
					quantity: 1,
					previousQuantity: 1,
					newQuantity: 0,
				}),
			]);

			expect(finalStatus(tx)).toBe(SaleStatus.CONFIRMED);
			const confirm = tx.sale.updateMany.mock.calls[0][0].data;
			expect(confirm.confirmedAt).toBeInstanceOf(Date);
			// A seller confirming a sale that needs no authorization is not an authorizer.
			expect(confirm).not.toHaveProperty("authorizedById");

			for (const write of WRITES(root)) {
				expect(write).not.toHaveBeenCalled();
			}
		});

		it("BR-SAL-01 / BR-SAL-04: copies price and warranty from the product and stores the totals", async () => {
			tx.stock.updateManyAndReturn.mockResolvedValue([{ quantity: 0 }]);

			await service.create(
				{ ...normalSale, shippingAddress: "  Del parque 2c al sur  " },
				SELLER,
			);

			const data = tx.sale.create.mock.calls[0][0].data;
			expect({
				customerId: data.customerId,
				sellerId: data.sellerId,
				shippingAddress: data.shippingAddress,
				subtotal: data.subtotal.toFixed(2),
				discountTotal: data.discountTotal.toFixed(2),
				total: data.total.toFixed(2),
			}).toEqual({
				customerId: "customer-1",
				sellerId: "seller-1",
				shippingAddress: "Del parque 2c al sur",
				subtotal: "31200.50", // 2 × 15000 + 1 × 1200.50
				discountTotal: "50.00",
				total: "31150.50",
			});
			expect(
				data.items.create.map(
					(item: {
						productId: string;
						unitPrice: Prisma.Decimal;
						unitDiscount: Prisma.Decimal;
						subtotal: Prisma.Decimal;
						warrantyMonths: number;
					}) => [
						item.productId,
						item.unitPrice.toFixed(2),
						item.unitDiscount.toFixed(2),
						item.subtotal.toFixed(2),
						item.warrantyMonths,
					],
				),
			).toEqual([
				["prod-1", "15000.00", "0.00", "30000.00", 12],
				["prod-2", "1200.50", "50.00", "1150.50", 6],
			]);
		});

		it("BR-INV-03 / RNF-6: when a line has no stock left at confirmation the sale fails with 409 and no write escapes the transaction", async () => {
			// The check passed, but another sale took the last unit of prod-2 before the decrement.
			tx.stock.updateManyAndReturn
				.mockResolvedValueOnce([{ quantity: 3 }])
				.mockResolvedValueOnce([]);
			tx.product.findUnique.mockResolvedValue({ name: "Licuadora" });
			tx.warehouse.findUnique.mockResolvedValue({ name: "Bodega 1" });

			const result = service.create(normalSale, SELLER);

			await expect(result).rejects.toBeInstanceOf(ConflictException);
			await expect(result).rejects.toThrow(
				"Existencias insuficientes de Licuadora en Bodega 1",
			);
			// The error leaves `$transaction`, so Prisma rolls back the first decrement and the sale.
			expect(root.$transaction).toHaveBeenCalledTimes(1);
			expect(tx.inventoryMovement.create).toHaveBeenCalledTimes(1);
			for (const write of WRITES(root)) {
				expect(write).not.toHaveBeenCalled();
			}
			expect(root.sale.findUnique).not.toHaveBeenCalled();
		});

		it("BR-SAL-05: not enough stock in the chosen warehouse is rejected at registration, before anything is written", async () => {
			await expect(
				service.create(
					{
						customerId: "customer-1",
						// prod-1 has 5 units in Bodega 2 and none in Bodega 1.
						items: [
							{ productId: "prod-1", warehouseId: "warehouse-1", quantity: 1 },
						],
					},
					SELLER,
				),
			).rejects.toThrow(
				"Existencias insuficientes de Refrigeradora 10 pies en Bodega 1",
			);

			for (const write of [...WRITES(tx), ...WRITES(root)]) {
				expect(write).not.toHaveBeenCalled();
			}
		});

		it("BR-SAL-03 / BR-SAL-07: a sale that needs authorization stays PENDING_AUTHORIZATION and does not touch Stock", async () => {
			await service.create(discountedSale, SELLER);

			expect(finalStatus(tx)).toBe(SaleStatus.PENDING_AUTHORIZATION);
			expect(tx.sale.create.mock.calls[0][0].data).not.toHaveProperty(
				"confirmedAt",
			);
			expect(tx.sale.updateMany).not.toHaveBeenCalled();
			expect(tx.stock.updateManyAndReturn).not.toHaveBeenCalled();
			expect(tx.inventoryMovement.create).not.toHaveBeenCalled();
		});

		it("BR-SAL-05: a pending sale is still rejected when there is not enough stock", async () => {
			await expect(
				service.create(
					{
						...discountedSale,
						items: [{ ...discountedSale.items[0], quantity: 6 }],
					},
					SELLER,
				),
			).rejects.toBeInstanceOf(ConflictException);
			expect(tx.sale.create).not.toHaveBeenCalled();
		});

		it("S-04 / BR-SAL-06: an ADMIN's sale over the discount limit is confirmed at once with the admin as authorizer", async () => {
			tx.stock.updateManyAndReturn.mockResolvedValue([{ quantity: 4 }]);

			await service.create(discountedSale, ADMIN);

			expect(finalStatus(tx)).toBe(SaleStatus.CONFIRMED);
			expect(tx.sale.updateMany.mock.calls[0][0].data).toMatchObject({
				status: SaleStatus.CONFIRMED,
				authorizedById: "admin-1",
				authorizedAt: expect.any(Date),
			});
			expect(tx.sale.create.mock.calls[0][0].data.sellerId).toBe("admin-1");
			expect(tx.stock.updateManyAndReturn).toHaveBeenCalledTimes(1);
		});

		it("BR-SAL-02: a discount above the unit price is rejected", async () => {
			await expect(
				service.create(
					{
						customerId: "customer-1",
						items: [
							{
								productId: "prod-2",
								warehouseId: "warehouse-1",
								quantity: 1,
								unitDiscount: 1200.51,
							},
						],
					},
					ADMIN,
				),
			).rejects.toBeInstanceOf(BadRequestException);
			expect(tx.sale.create).not.toHaveBeenCalled();
		});

		it("BR-SAL-05: an inactive customer or product is rejected (400) and an unknown warehouse gives 404", async () => {
			tx.customer.findUnique.mockResolvedValueOnce({ isActive: false });
			await expect(service.create(normalSale, SELLER)).rejects.toBeInstanceOf(
				BadRequestException,
			);

			tx.product.findMany.mockResolvedValueOnce([
				PRODUCTS[0],
				{ ...PRODUCTS[1], status: false },
			]);
			await expect(service.create(normalSale, SELLER)).rejects.toThrow(
				'El producto "Licuadora" está inactivo',
			);

			tx.warehouse.findMany.mockResolvedValueOnce([WAREHOUSES[1]]);
			await expect(service.create(normalSale, SELLER)).rejects.toBeInstanceOf(
				NotFoundException,
			);

			expect(tx.sale.create).not.toHaveBeenCalled();
		});

		it("rejects the same product twice from the same warehouse", async () => {
			await expect(
				service.create(
					{
						customerId: "customer-1",
						items: [
							{ productId: "prod-1", warehouseId: "warehouse-2", quantity: 2 },
							{ productId: "prod-1", warehouseId: "warehouse-2", quantity: 1 },
						],
					},
					SELLER,
				),
			).rejects.toBeInstanceOf(BadRequestException);
			expect(tx.sale.create).not.toHaveBeenCalled();
		});
	});

	describe("confirmSale", () => {
		const pendingSale = {
			id: "sale-1",
			items: [
				{ productId: "prod-2", warehouseId: "warehouse-1", quantity: 1 },
				{ productId: "prod-1", warehouseId: "warehouse-2", quantity: 2 },
			],
		};

		it("BR-SAL-07: a sale that is no longer pending gives 409 and takes no stock", async () => {
			tx.sale.updateMany.mockResolvedValue({ count: 0 });

			await expect(
				service.confirmSale(tx as never, pendingSale, ADMIN),
			).rejects.toBeInstanceOf(ConflictException);
			expect(tx.sale.updateMany.mock.calls[0][0].where).toEqual({
				id: "sale-1",
				status: SaleStatus.PENDING_AUTHORIZATION,
			});
			expect(tx.stock.updateManyAndReturn).not.toHaveBeenCalled();
		});

		it("BR-INV-03: takes stock rows in one fixed order, so two sales sharing rows cannot deadlock", async () => {
			tx.stock.updateManyAndReturn.mockResolvedValue([{ quantity: 0 }]);

			await service.confirmSale(tx as never, pendingSale, ADMIN);

			expect(
				tx.stock.updateManyAndReturn.mock.calls.map(
					([arg]) => arg.where.productId,
				),
			).toEqual(["prod-1", "prod-2"]);
		});
	});

	describe("authorize", () => {
		const storedItems = [
			{ productId: "prod-1", warehouseId: "warehouse-2", quantity: 3 },
		];

		beforeEach(() => {
			tx.sale.findUnique.mockResolvedValue({ items: storedItems });
			root.sale.findUnique.mockResolvedValue(
				saleRow({ authorizedById: "admin-1" }),
			);
		});

		it("BR-SAL-06 / BR-SAL-07: authorizing takes the stored lines from Stock and leaves the sale CONFIRMED with the admin as authorizer", async () => {
			tx.stock.updateManyAndReturn.mockResolvedValue([{ quantity: 2 }]);

			const sale = await service.authorize("sale-1", ADMIN);

			expect(tx.sale.updateMany.mock.calls[0][0]).toEqual({
				where: { id: "sale-1", status: SaleStatus.PENDING_AUTHORIZATION },
				data: {
					status: SaleStatus.CONFIRMED,
					confirmedAt: expect.any(Date),
					authorizedById: "admin-1",
					authorizedAt: expect.any(Date),
				},
			});
			expect(tx.stock.updateManyAndReturn).toHaveBeenCalledWith(
				expect.objectContaining({
					where: {
						productId: "prod-1",
						warehouseId: "warehouse-2",
						quantity: { gte: 3 },
					},
					data: { quantity: { decrement: 3 } },
				}),
			);
			expect(tx.inventoryMovement.create.mock.calls[0][0].data).toMatchObject({
				type: MovementType.EXIT,
				previousQuantity: 5,
				newQuantity: 2,
				referenceId: "sale-1",
				userId: "admin-1",
			});
			for (const write of WRITES(root)) {
				expect(write).not.toHaveBeenCalled();
			}
			expect(sale).toMatchObject({ id: "sale-1", authorizedById: "admin-1" });
		});

		it("BR-SAL-06: authorizing the same sale twice gives 409 the second time and takes the stock once", async () => {
			// The database row: the conditional update only matches while the sale is pending.
			let status: SaleStatus = SaleStatus.PENDING_AUTHORIZATION;
			tx.sale.updateMany.mockImplementation(
				async (arg: {
					where: { status: SaleStatus };
					data: { status: SaleStatus };
				}) => {
					if (arg.where.status !== status) return { count: 0 };
					status = arg.data.status;
					return { count: 1 };
				},
			);
			tx.stock.updateManyAndReturn.mockResolvedValue([{ quantity: 2 }]);

			const results = await Promise.allSettled([
				service.authorize("sale-1", ADMIN),
				service.authorize("sale-1", ADMIN),
			]);

			expect(results.map((r) => r.status)).toEqual(["fulfilled", "rejected"]);
			const second = (results[1] as PromiseRejectedResult).reason;
			expect(second).toBeInstanceOf(ConflictException);
			expect(second.message).toBe(
				"La venta ya no está pendiente de autorización.",
			);
			expect(status).toBe(SaleStatus.CONFIRMED);
			expect(tx.stock.updateManyAndReturn).toHaveBeenCalledTimes(1);
			expect(tx.inventoryMovement.create).toHaveBeenCalledTimes(1);
		});

		it("BR-SAL-07: without stock left the approval fails with 409 and rolls back, so the sale stays pending", async () => {
			tx.stock.updateManyAndReturn.mockResolvedValue([]);
			tx.product.findUnique.mockResolvedValue({
				name: "Refrigeradora 10 pies",
			});
			tx.warehouse.findUnique.mockResolvedValue({ name: "Bodega 2" });

			const result = service.authorize("sale-1", ADMIN);

			await expect(result).rejects.toBeInstanceOf(ConflictException);
			await expect(result).rejects.toThrow(
				"Existencias insuficientes de Refrigeradora 10 pies en Bodega 2",
			);
			// The status change was written on `tx`; the error leaving `$transaction` undoes it.
			expect(root.$transaction).toHaveBeenCalledTimes(1);
			expect(tx.inventoryMovement.create).not.toHaveBeenCalled();
			for (const write of WRITES(root)) {
				expect(write).not.toHaveBeenCalled();
			}
		});

		it("an unknown sale gives 404", async () => {
			tx.sale.findUnique.mockResolvedValue(null);

			await expect(service.authorize("missing", ADMIN)).rejects.toBeInstanceOf(
				NotFoundException,
			);
			expect(tx.sale.updateMany).not.toHaveBeenCalled();
		});
	});

	describe("reject", () => {
		beforeEach(() => {
			root.sale.updateMany.mockResolvedValue({ count: 1 });
			root.sale.findUnique.mockResolvedValue(
				saleRow({
					status: SaleStatus.IN_PROGRESS,
					rejectionReason: "Descuento muy alto",
				}),
			);
		});

		it("BR-SAL-06: rejecting a pending sale sends it back to IN_PROGRESS with the reason, without touching Stock", async () => {
			const sale = await service.reject("sale-1", "Descuento muy alto", ADMIN);

			expect(root.sale.updateMany).toHaveBeenCalledWith({
				where: { id: "sale-1", status: SaleStatus.PENDING_AUTHORIZATION },
				data: {
					status: SaleStatus.IN_PROGRESS,
					rejectionReason: "Descuento muy alto",
				},
			});
			expect(root.stock.updateManyAndReturn).not.toHaveBeenCalled();
			expect(sale).toMatchObject({
				status: SaleStatus.IN_PROGRESS,
				rejectionReason: "Descuento muy alto",
			});
		});

		it("BR-SAL-06: a sale that is no longer pending gives 409; an unknown one gives 404", async () => {
			root.sale.updateMany.mockResolvedValue({ count: 0 });

			root.sale.count.mockResolvedValueOnce(1);
			await expect(
				service.reject("sale-1", "Descuento muy alto", ADMIN),
			).rejects.toBeInstanceOf(ConflictException);

			root.sale.count.mockResolvedValueOnce(0);
			await expect(
				service.reject("missing", "Descuento muy alto", ADMIN),
			).rejects.toBeInstanceOf(NotFoundException);
		});
	});

	describe("findPendingAuthorization", () => {
		it("D-05: lists only pending sales, oldest first, each line with why it needs authorization", async () => {
			root.sale.findMany.mockResolvedValue([
				saleRow({ status: SaleStatus.PENDING_AUTHORIZATION }),
			]);
			root.sale.count.mockResolvedValue(11);

			const result = await service.findPendingAuthorization({ page: 2 });

			const args = root.sale.findMany.mock.calls[0][0];
			expect(args).toMatchObject({
				where: { status: SaleStatus.PENDING_AUTHORIZATION },
				orderBy: [{ createdAt: "asc" }, { id: "asc" }],
				skip: 10,
				take: 10,
			});
			expect(root.sale.count).toHaveBeenCalledWith({
				where: { status: SaleStatus.PENDING_AUTHORIZATION },
			});
			expect(result).toMatchObject({
				total: 11,
				page: 2,
				limit: 10,
				totalPages: 2,
			});
			expect(result.data[0]).toMatchObject({
				sellerName: "Vendedor Uno",
				customerName: "María López",
				discountTotal: "50.00",
			});
			// BR-SAL-03: 3 units with a discount.
			expect(result.data[0].items[0].authorizationReason).toBe(
				"WHOLESALE_DISCOUNT",
			);
		});
	});

	describe("update (resubmit)", () => {
		beforeEach(() => {
			tx.sale.findUnique.mockResolvedValue({
				sellerId: "seller-1",
				status: SaleStatus.IN_PROGRESS,
			});
		});

		it("BR-SAL-06: resubmitting a rejected sale without the big discount replaces its lines and confirms it", async () => {
			tx.stock.updateManyAndReturn.mockResolvedValue([{ quantity: 0 }]);

			await service.update("sale-1", normalSale, SELLER);

			expect(tx.sale.updateMany.mock.calls[0][0]).toMatchObject({
				where: { id: "sale-1", status: SaleStatus.IN_PROGRESS },
				data: { customerId: "customer-1", rejectionReason: null },
			});
			expect(tx.saleItem.deleteMany).toHaveBeenCalledWith({
				where: { saleId: "sale-1" },
			});
			expect(
				tx.saleItem.createMany.mock.calls[0][0].data.map(
					(item: { saleId: string; productId: string }) => [
						item.saleId,
						item.productId,
					],
				),
			).toEqual([
				["sale-1", "prod-1"],
				["sale-1", "prod-2"],
			]);
			expect(finalStatus(tx)).toBe(SaleStatus.CONFIRMED);
			expect(tx.stock.updateManyAndReturn).toHaveBeenCalledTimes(2);
		});

		it("BR-SAL-06: resubmitting with a discount over the limit goes back to the queue without touching Stock", async () => {
			await service.update("sale-1", discountedSale, SELLER);

			expect(finalStatus(tx)).toBe(SaleStatus.PENDING_AUTHORIZATION);
			expect(tx.stock.updateManyAndReturn).not.toHaveBeenCalled();
		});

		it("BR-SAL-08: only an IN_PROGRESS sale can be edited", async () => {
			for (const status of [
				SaleStatus.PENDING_AUTHORIZATION,
				SaleStatus.CONFIRMED,
				SaleStatus.INVOICED,
			]) {
				tx.sale.findUnique.mockResolvedValueOnce({
					sellerId: "seller-1",
					status,
				});
				await expect(
					service.update("sale-1", normalSale, SELLER),
				).rejects.toBeInstanceOf(ConflictException);
			}
			expect(tx.sale.updateMany).not.toHaveBeenCalled();
		});

		it("BR-SAL-08: another seller cannot edit the sale (404); ADMIN can", async () => {
			await expect(
				service.update("sale-1", normalSale, OTHER_SELLER),
			).rejects.toBeInstanceOf(NotFoundException);
			expect(tx.sale.updateMany).not.toHaveBeenCalled();

			tx.stock.updateManyAndReturn.mockResolvedValue([{ quantity: 0 }]);
			await service.update("sale-1", normalSale, ADMIN);
			expect(tx.sale.updateMany).toHaveBeenCalled();
		});

		it("a concurrent resubmission that changed the status first gives 409", async () => {
			tx.sale.updateMany.mockResolvedValueOnce({ count: 0 });

			await expect(
				service.update("sale-1", normalSale, SELLER),
			).rejects.toBeInstanceOf(ConflictException);
			expect(tx.saleItem.createMany).not.toHaveBeenCalled();
		});
	});

	describe("read", () => {
		it("BR-SAL-10: a SELLER cannot read another seller's sale (404)", async () => {
			root.sale.findUnique.mockResolvedValue(saleRow({ sellerId: "seller-2" }));

			await expect(service.findOne("sale-1", SELLER)).rejects.toBeInstanceOf(
				NotFoundException,
			);
			await expect(service.findOne("sale-1", ADMIN)).resolves.toMatchObject({
				id: "sale-1",
			});
		});

		it("the detail has lines with money as 2-decimal strings, seller, authorizer and why each line needs authorization", async () => {
			root.sale.findUnique.mockResolvedValue(
				saleRow({
					status: SaleStatus.IN_PROGRESS,
					rejectionReason: "Descuento muy alto",
					authorizedBy: null,
				}),
			);

			const sale = await service.findOne("sale-1", SELLER);

			expect(sale).toMatchObject({
				status: SaleStatus.IN_PROGRESS,
				customerName: "María López",
				sellerName: "Vendedor Uno",
				authorizedByName: null,
				rejectionReason: "Descuento muy alto",
				total: "31150.50",
				itemCount: 1,
			});
			expect(sale.items[0]).toEqual({
				id: "item-1",
				productId: "prod-1",
				productName: "Refrigeradora 10 pies",
				productBarcode: "7501",
				warehouseId: "warehouse-2",
				warehouseName: "Bodega 2",
				quantity: 3,
				unitPrice: "15000.00",
				unitDiscount: "10.00",
				subtotal: "44970.00",
				warrantyMonths: 12,
				// BR-SAL-03: 3 units with a discount.
				authorizationReason: "WHOLESALE_DISCOUNT",
			});
		});

		it("BR-SAL-10: a SELLER only lists their own sales, even when asking for another seller", async () => {
			root.sale.findMany.mockResolvedValue([]);
			root.sale.count.mockResolvedValue(0);

			await service.findAll({ sellerId: "seller-2" }, SELLER);

			expect(root.sale.findMany.mock.calls[0][0].where.sellerId).toBe(
				"seller-1",
			);
			expect(root.sale.count.mock.calls[0][0].where.sellerId).toBe("seller-1");
		});

		it("BR-SAL-10: ADMIN filters by customer, seller, status and whole Nicaragua days (D-16)", async () => {
			root.sale.findMany.mockResolvedValue([
				{ ...saleRow(), _count: { items: 1 } },
			]);
			root.sale.count.mockResolvedValue(1);

			const result = await service.findAll(
				{
					customerId: "customer-1",
					sellerId: "seller-2",
					status: SaleStatus.CONFIRMED,
					from: "2026-12-01",
					to: "2026-12-03",
				},
				ADMIN,
			);

			const { where, take } = root.sale.findMany.mock.calls[0][0];
			expect(where).toEqual({
				customerId: "customer-1",
				sellerId: "seller-2",
				status: SaleStatus.CONFIRMED,
				createdAt: {
					gte: new Date("2026-12-01T06:00:00.000Z"),
					lte: new Date("2026-12-04T05:59:59.999Z"),
				},
			});
			expect(take).toBe(10);
			expect(result).toMatchObject({ total: 1, page: 1, limit: 10 });
			expect(result.data[0]).toMatchObject({ itemCount: 1, total: "31150.50" });
			expect(result.data[0]).not.toHaveProperty("items");
		});
	});
});
