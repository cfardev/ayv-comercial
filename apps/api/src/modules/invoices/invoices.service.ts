import {
	ConflictException,
	Injectable,
	NotFoundException,
	UnprocessableEntityException,
} from "@nestjs/common";
import {
	CustomerType,
	Prisma,
	SaleStatus,
} from "../../../generated/prisma/client.js";
import { PrismaService } from "../../common/prisma/prisma.service.js";
import { businessDayRange } from "../../common/utils/business-day.js";
import type {
	ListInvoicesDto,
	ListPendingInvoicesDto,
} from "./dto/list-invoices.dto.js";
import type {
	InvoiceAmounts,
	InvoiceEntity,
	InvoiceLineEntity,
	PendingInvoiceEntity,
} from "./entities/invoice.entity.js";
import type { PaginatedResult } from "./interfaces/paginated-result.interface.js";
import { displayNumber, invoiceAmounts } from "./invoice-rules.js";

const LINES_INCLUDE = {
	include: { product: { select: { name: true, barcode: true } } },
	orderBy: { id: "asc" },
} satisfies Prisma.Sale$itemsArgs;

const FULL_NAME = { select: { fullName: true } } as const;

const LIST_INCLUDE = {
	issuedBy: FULL_NAME,
	sale: { select: { seller: FULL_NAME } },
} satisfies Prisma.InvoiceInclude;

const DETAIL_INCLUDE = {
	issuedBy: FULL_NAME,
	sale: { select: { seller: FULL_NAME, items: LINES_INCLUDE } },
} satisfies Prisma.InvoiceInclude;

const PENDING_INCLUDE = {
	customer: true,
	seller: FULL_NAME,
	items: LINES_INCLUDE,
} satisfies Prisma.SaleInclude;

type ListRow = Prisma.InvoiceGetPayload<{ include: typeof LIST_INCLUDE }>;
type LineRow = Prisma.SaleItemGetPayload<{
	include: typeof LINES_INCLUDE.include;
}>;

function money(value: Prisma.Decimal): string {
	return value.toFixed(2);
}

function presentAmounts(amounts: {
	subtotal: Prisma.Decimal;
	taxRate: Prisma.Decimal;
	tax: Prisma.Decimal;
	total: Prisma.Decimal;
}): InvoiceAmounts {
	return {
		subtotal: money(amounts.subtotal),
		taxRate: amounts.taxRate.toString(),
		tax: money(amounts.tax),
		total: money(amounts.total),
	};
}

function presentLine(item: LineRow): InvoiceLineEntity {
	return {
		productId: item.productId,
		productName: item.product.name,
		productBarcode: item.product.barcode,
		quantity: item.quantity,
		unitPrice: money(item.unitPrice),
		unitDiscount: money(item.unitDiscount),
		subtotal: money(item.subtotal),
		warrantyMonths: item.warrantyMonths,
	};
}

function paginate(filters: { page?: number; limit?: number }) {
	const page = Math.max(1, filters.page ?? 1);
	const limit = Math.min(100, Math.max(1, filters.limit ?? 10));
	return { page, limit, skip: (page - 1) * limit };
}

@Injectable()
export class InvoicesService {
	constructor(private readonly prisma: PrismaService) {}

	private summary(row: ListRow): InvoiceEntity {
		return {
			id: row.id,
			number: row.number,
			displayNumber: displayNumber(row.number),
			saleId: row.saleId,
			issuedAt: row.issuedAt,
			issuedById: row.issuedById,
			issuedByName: row.issuedBy.fullName,
			sellerName: row.sale.seller.fullName,
			customerType: row.customerType,
			customerName: row.customerName,
			customerIdCard: row.customerIdCard,
			customerRuc: row.customerRuc,
			customerPhone: row.customerPhone,
			customerAddress: row.customerAddress,
			...presentAmounts(row),
		};
	}

	/**
	 * BR-FAC-01..05: invoices a `CONFIRMED` sale in one interactive transaction
	 * (RNF-6). Any error rolls back the sale status and the number.
	 */
	async create(saleId: string, issuedById: string): Promise<InvoiceEntity> {
		const invoiceId = await this.prisma.$transaction(async (tx) => {
			// BR-FAC-01: conditional, so a pending, invoiced or concurrently invoiced sale gets 409.
			const { count } = await tx.sale.updateMany({
				where: { id: saleId, status: SaleStatus.CONFIRMED },
				data: { status: SaleStatus.INVOICED },
			});
			if (count === 0) {
				throw new ConflictException(
					"La venta no existe, no está confirmada o ya fue facturada.",
				);
			}

			const sale = await tx.sale.findUniqueOrThrow({
				where: { id: saleId },
				select: { total: true, customer: true },
			});
			const { customer } = sale;
			// BR-FAC-03
			if (customer.type === CustomerType.COMPANY && !customer.ruc?.trim()) {
				throw new UnprocessableEntityException(
					"Datos del cliente incompletos: falta el RUC.",
				);
			}

			// BR-FAC-02: the row lock holds until commit, so invoices take numbers in turn and a rollback frees the number.
			const [sequence] = await tx.$queryRaw<{ last_value: number }[]>`
				UPDATE document_sequences SET last_value = last_value + 1
				WHERE key = 'INVOICE' RETURNING last_value`;
			if (!sequence) {
				throw new Error("document_sequences has no INVOICE row.");
			}

			const invoice = await tx.invoice.create({
				data: {
					number: sequence.last_value,
					saleId,
					issuedById,
					// BR-FAC-05: frozen copy of the customer.
					customerType: customer.type,
					customerName: customer.name,
					customerIdCard: customer.idCard,
					customerRuc: customer.ruc,
					customerPhone: customer.phone,
					customerAddress: customer.address,
					...invoiceAmounts(sale.total),
				},
				select: { id: true },
			});
			return invoice.id;
		});
		return this.findOne(invoiceId);
	}

	/** `CONFIRMED` sales are exactly the ones without an invoice (BR-FAC-01); oldest first. */
	async findPending(
		filters: ListPendingInvoicesDto,
	): Promise<PaginatedResult<PendingInvoiceEntity>> {
		const { page, limit, skip } = paginate(filters);
		const q = filters.search?.trim();
		const where: Prisma.SaleWhereInput = { status: SaleStatus.CONFIRMED };
		if (q) {
			where.OR = [
				{ customer: { name: { contains: q, mode: "insensitive" } } },
				{ seller: { fullName: { contains: q, mode: "insensitive" } } },
			];
		}

		const [rows, total] = await Promise.all([
			this.prisma.sale.findMany({
				where,
				skip,
				take: limit,
				orderBy: { confirmedAt: "asc" },
				include: PENDING_INCLUDE,
			}),
			this.prisma.sale.count({ where }),
		]);

		return {
			data: rows.map((row) => ({
				saleId: row.id,
				customerId: row.customerId,
				sellerName: row.seller.fullName,
				confirmedAt: row.confirmedAt,
				customerType: row.customer.type,
				customerName: row.customer.name,
				customerIdCard: row.customer.idCard,
				customerRuc: row.customer.ruc,
				customerPhone: row.customer.phone,
				customerAddress: row.customer.address,
				items: row.items.map(presentLine),
				...presentAmounts(invoiceAmounts(row.total)),
			})),
			total,
			page,
			limit,
			totalPages: Math.ceil(total / limit),
		};
	}

	async findAll(
		filters: ListInvoicesDto,
	): Promise<PaginatedResult<InvoiceEntity>> {
		const { page, limit, skip } = paginate(filters);
		const where: Prisma.InvoiceWhereInput = { number: filters.number };
		const q = filters.customer?.trim();
		if (q) {
			where.OR = [
				{ customerName: { contains: q, mode: "insensitive" } },
				{ customerRuc: { contains: q, mode: "insensitive" } },
				{ customerIdCard: { contains: q, mode: "insensitive" } },
			];
		}
		if (filters.from || filters.to) {
			where.issuedAt = businessDayRange(filters.from, filters.to);
		}

		const [rows, total] = await Promise.all([
			this.prisma.invoice.findMany({
				where,
				skip,
				take: limit,
				orderBy: { number: "desc" },
				include: LIST_INCLUDE,
			}),
			this.prisma.invoice.count({ where }),
		]);

		return {
			data: rows.map((row) => this.summary(row)),
			total,
			page,
			limit,
			totalPages: Math.ceil(total / limit),
		};
	}

	/** BR-FAC-06/07: everything the printed invoice shows; reprint any time. */
	async findOne(id: string): Promise<InvoiceEntity> {
		const row = await this.prisma.invoice.findUnique({
			where: { id },
			include: DETAIL_INCLUDE,
		});
		if (!row) {
			throw new NotFoundException(`Factura con id "${id}" no encontrada.`);
		}
		return { ...this.summary(row), items: row.sale.items.map(presentLine) };
	}
}
