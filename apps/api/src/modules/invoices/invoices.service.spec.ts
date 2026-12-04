import {
	ConflictException,
	NotFoundException,
	UnprocessableEntityException,
} from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	CustomerType,
	Prisma,
	SaleStatus,
} from "../../../generated/prisma/client.js";
import type { PrismaService } from "../../common/prisma/prisma.service.js";
import { InvoicesService } from "./invoices.service.js";

interface CustomerRecord {
	type: CustomerType;
	name: string;
	idCard: string | null;
	ruc: string | null;
	phone: string;
	address: string | null;
}

interface SaleRecord {
	status: SaleStatus;
	total: Prisma.Decimal;
	customer: CustomerRecord;
}

interface InvoiceData {
	number: number;
	saleId: string;
	[field: string]: unknown;
}

interface Store {
	lastValue: number;
	sales: Record<string, SaleRecord>;
	invoices: InvoiceData[];
}

const ISSUED_AT = new Date("2026-12-04T16:00:00Z");

const LINE = {
	id: "item-1",
	productId: "prod-1",
	quantity: 2,
	unitPrice: new Prisma.Decimal("15000"),
	unitDiscount: new Prisma.Decimal("10"),
	subtotal: new Prisma.Decimal("29980"),
	warrantyMonths: 12,
	product: { name: "Refrigeradora 10 pies", barcode: "7501" },
};

const PERSON: CustomerRecord = {
	type: CustomerType.INDIVIDUAL,
	name: "María López",
	idCard: null,
	ruc: null,
	phone: "8888-0000",
	address: "Del parque 2c al sur",
};

const COMPANY: CustomerRecord = {
	type: CustomerType.COMPANY,
	name: "Hotel El Lago S.A.",
	idCard: null,
	ruc: "J0310000000001",
	phone: "2222-0000",
	address: null,
};

/** Set to make the next `invoice.create` throw, after the counter already moved. */
let failNextInvoiceCreate: Error | undefined;

/** Prisma calls the service makes, over `s`. */
function clientOver(s: Store) {
	return {
		sale: {
			updateMany: vi.fn(
				async (args: {
					where: { id: string; status: SaleStatus };
					data: { status: SaleStatus };
				}) => {
					const sale = s.sales[args.where.id];
					if (!sale || sale.status !== args.where.status) return { count: 0 };
					sale.status = args.data.status;
					return { count: 1 };
				},
			),
			findUniqueOrThrow: vi.fn(
				async (args: { where: { id: string } }) => s.sales[args.where.id],
			),
			findMany: vi.fn(),
			count: vi.fn(),
		},
		$queryRaw: vi.fn(async () => {
			s.lastValue += 1;
			return [{ last_value: s.lastValue }];
		}),
		invoice: {
			create: vi.fn(async (args: { data: InvoiceData }) => {
				if (failNextInvoiceCreate) {
					const error = failNextInvoiceCreate;
					failNextInvoiceCreate = undefined;
					throw error;
				}
				// The unique indexes on `number` and `sale_id`.
				if (
					s.invoices.some(
						(i) =>
							i.number === args.data.number || i.saleId === args.data.saleId,
					)
				) {
					throw new Error("Unique constraint failed");
				}
				s.invoices.push(args.data);
				return { id: `invoice-${args.data.number}` };
			}),
			findUnique: vi.fn(async (args: { where: { id: string } }) => {
				const data = s.invoices.find(
					(i) => `invoice-${i.number}` === args.where.id,
				);
				return (
					data && {
						...data,
						id: args.where.id,
						issuedAt: ISSUED_AT,
						issuedBy: { fullName: "Marbely López" },
						sale: { seller: { fullName: "Vendedor Uno" }, items: [LINE] },
					}
				);
			}),
			findMany: vi.fn(),
			count: vi.fn(),
		},
	};
}

function copy(s: Store): Store {
	return {
		lastValue: s.lastValue,
		sales: Object.fromEntries(
			Object.entries(s.sales).map(([id, sale]) => [id, { ...sale }]),
		),
		invoices: [...s.invoices],
	};
}

describe("InvoicesService", () => {
	let store: Store;
	let root: ReturnType<typeof clientOver>;
	let service: InvoicesService;

	beforeEach(() => {
		failNextInvoiceCreate = undefined;
		store = {
			lastValue: 0,
			sales: {
				"sale-1": {
					status: SaleStatus.CONFIRMED,
					total: new Prisma.Decimal("31150.50"),
					customer: PERSON,
				},
				"sale-2": {
					status: SaleStatus.CONFIRMED,
					total: new Prisma.Decimal("1000"),
					customer: COMPANY,
				},
				"sale-no-ruc": {
					status: SaleStatus.CONFIRMED,
					total: new Prisma.Decimal("500"),
					customer: { ...COMPANY, ruc: null },
				},
				"sale-pending": {
					status: SaleStatus.PENDING_AUTHORIZATION,
					total: new Prisma.Decimal("500"),
					customer: PERSON,
				},
				"sale-in-progress": {
					status: SaleStatus.IN_PROGRESS,
					total: new Prisma.Decimal("500"),
					customer: PERSON,
				},
			},
			invoices: [],
		};
		root = clientOver(store);
		// Like Postgres: the callback works on a copy that is kept only if it succeeds.
		const $transaction = async <T>(
			fn: (tx: ReturnType<typeof clientOver>) => Promise<T>,
		) => {
			const work = copy(store);
			const result = await fn(clientOver(work));
			Object.assign(store, work);
			return result;
		};
		service = new InvoicesService({
			...root,
			$transaction,
		} as unknown as PrismaService);
	});

	describe("create", () => {
		it("BR-FAC-02: two invoices in a row get numbers 1 and 2, shown as 000001 and 000002", async () => {
			const first = await service.create("sale-1", "billing-1");
			const second = await service.create("sale-2", "billing-1");

			expect([first.number, second.number]).toEqual([1, 2]);
			expect([first.displayNumber, second.displayNumber]).toEqual([
				"000001",
				"000002",
			]);
			expect(store.lastValue).toBe(2);
		});

		it("BR-FAC-01: the sale becomes INVOICED in the same transaction", async () => {
			const invoice = await service.create("sale-1", "billing-1");

			expect(store.sales["sale-1"].status).toBe(SaleStatus.INVOICED);
			expect(invoice.saleId).toBe("sale-1");
			expect(invoice.issuedById).toBe("billing-1");
		});

		it("BR-FAC-02: a failure after the counter moved uses no number; the next valid invoice gets the expected one", async () => {
			failNextInvoiceCreate = new Error("connection lost");
			await expect(service.create("sale-1", "billing-1")).rejects.toThrow(
				"connection lost",
			);
			expect(store.lastValue).toBe(0);
			expect(store.sales["sale-1"].status).toBe(SaleStatus.CONFIRMED);

			const invoice = await service.create("sale-1", "billing-1");
			expect(invoice.number).toBe(1);
		});

		it.each([
			null,
			"   ",
		])("BR-FAC-03: a company with RUC %j gets 422, the sale stays CONFIRMED and the counter does not move", async (ruc) => {
			store.sales["sale-no-ruc"].customer = { ...COMPANY, ruc };

			await expect(
				service.create("sale-no-ruc", "billing-1"),
			).rejects.toBeInstanceOf(UnprocessableEntityException);
			expect(store.sales["sale-no-ruc"].status).toBe(SaleStatus.CONFIRMED);
			expect(store.invoices).toEqual([]);

			const invoice = await service.create("sale-1", "billing-1");
			expect(invoice.number).toBe(1);
		});

		it("BR-FAC-03: a person without cédula or RUC can be invoiced", async () => {
			const invoice = await service.create("sale-1", "billing-1");
			expect(invoice.customerIdCard).toBeNull();
		});

		it.each([
			"sale-pending",
			"sale-in-progress",
			"sale-missing",
		])("BR-FAC-01: invoicing %s gets 409 and uses no number", async (saleId) => {
			await expect(service.create(saleId, "billing-1")).rejects.toBeInstanceOf(
				ConflictException,
			);
			expect(store.lastValue).toBe(0);
		});

		it("BR-FAC-01: invoicing an already invoiced sale gets 409; one invoice per sale", async () => {
			await service.create("sale-1", "billing-1");

			await expect(
				service.create("sale-1", "billing-1"),
			).rejects.toBeInstanceOf(ConflictException);
			expect(store.invoices).toHaveLength(1);
			expect(store.lastValue).toBe(1);
		});

		it("BR-FAC-04: the invoice adds 15 % VAT to the sale total, rounded to cents", async () => {
			const invoice = await service.create("sale-1", "billing-1");

			expect(invoice).toMatchObject({
				subtotal: "31150.50",
				taxRate: "0.15",
				tax: "4672.58",
				total: "35823.08",
			});
		});

		it("BR-FAC-05 / BR-FAC-07: the invoice keeps the customer as it was at issue time and shows the lines, seller and issuer", async () => {
			const issued = await service.create("sale-2", "billing-1");
			store.sales["sale-2"].customer = { ...COMPANY, name: "Otro nombre" };
			const reprinted = await service.findOne(issued.id);

			expect(reprinted).toMatchObject({
				customerType: CustomerType.COMPANY,
				customerName: "Hotel El Lago S.A.",
				customerRuc: "J0310000000001",
				customerPhone: "2222-0000",
				customerAddress: null,
				sellerName: "Vendedor Uno",
				issuedByName: "Marbely López",
				issuedAt: ISSUED_AT,
			});
			expect(reprinted.items).toEqual([
				{
					productId: "prod-1",
					productName: "Refrigeradora 10 pies",
					productBarcode: "7501",
					quantity: 2,
					unitPrice: "15000.00",
					unitDiscount: "10.00",
					subtotal: "29980.00",
					warrantyMonths: 12,
				},
			]);
		});
	});

	describe("findOne", () => {
		it("an unknown invoice → 404", async () => {
			await expect(service.findOne("nope")).rejects.toBeInstanceOf(
				NotFoundException,
			);
		});
	});

	describe("findAll", () => {
		it("BR-FAC-06: filters by number, customer and Nicaragua-time dates (D-16), newest number first", async () => {
			root.invoice.findMany.mockResolvedValue([]);
			root.invoice.count.mockResolvedValue(0);

			await service.findAll({
				number: 12,
				customer: " lago ",
				from: "2026-12-01",
				to: "2026-12-04",
				page: 2,
				limit: 5,
			});

			const where = {
				number: 12,
				OR: [
					{ customerName: { contains: "lago", mode: "insensitive" } },
					{ customerRuc: { contains: "lago", mode: "insensitive" } },
					{ customerIdCard: { contains: "lago", mode: "insensitive" } },
				],
				issuedAt: {
					gte: new Date("2026-12-01T06:00:00.000Z"),
					lte: new Date("2026-12-05T05:59:59.999Z"),
				},
			};
			expect(root.invoice.findMany).toHaveBeenCalledWith(
				expect.objectContaining({
					where,
					skip: 5,
					take: 5,
					orderBy: { number: "desc" },
				}),
			);
			expect(root.invoice.count).toHaveBeenCalledWith({ where });
		});
	});

	describe("findPending", () => {
		it("lists CONFIRMED sales by customer or seller, with the invoice each would produce (BR-FAC-04)", async () => {
			root.sale.findMany.mockResolvedValue([
				{
					id: "sale-9",
					customerId: "customer-9",
					total: new Prisma.Decimal("1234.30"),
					confirmedAt: ISSUED_AT,
					customer: { id: "customer-9", ...COMPANY, ruc: null },
					seller: { fullName: "Vendedor Uno" },
					items: [LINE],
				},
			]);
			root.sale.count.mockResolvedValue(11);

			const result = await service.findPending({ search: "uno" });

			const where = {
				status: SaleStatus.CONFIRMED,
				OR: [
					{ customer: { name: { contains: "uno", mode: "insensitive" } } },
					{ seller: { fullName: { contains: "uno", mode: "insensitive" } } },
				],
			};
			expect(root.sale.findMany).toHaveBeenCalledWith(
				expect.objectContaining({ where, skip: 0, take: 10 }),
			);
			expect(result).toMatchObject({
				total: 11,
				page: 1,
				limit: 10,
				totalPages: 2,
			});
			expect(result.data[0]).toMatchObject({
				saleId: "sale-9",
				customerType: CustomerType.COMPANY,
				customerRuc: null,
				sellerName: "Vendedor Uno",
				subtotal: "1234.30",
				tax: "185.15",
				total: "1419.45",
			});
			expect(result.data[0].items).toHaveLength(1);
		});
	});
});
