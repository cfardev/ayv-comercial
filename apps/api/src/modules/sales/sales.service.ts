import {
	BadRequestException,
	ConflictException,
	Injectable,
	NotFoundException,
} from "@nestjs/common";
import {
	MovementType,
	Prisma,
	SaleStatus,
	type UserRole,
} from "../../../generated/prisma/client.js";
import {
	PERMISSION_KEYS,
	type PermissionKey,
} from "../../auth/permissions/permission-keys.js";
import { getPermissionsForRole } from "../../auth/permissions/role-permissions.map.js";
import { PrismaService } from "../../common/prisma/prisma.service.js";
import { businessDayRange } from "../../common/utils/business-day.js";
import type { CreateSaleDto } from "./dto/create-sale.dto.js";
import type { SaleEntity } from "./entities/sale.entity.js";
import type {
	PaginatedResult,
	SaleActor,
	SaleFilters,
	SaleToConfirm,
	SaleWithItems,
} from "./interfaces/sale-filters.interface.js";
import {
	authorizationReasons,
	requiresAuthorization,
	saleTotals,
} from "./sale-rules.js";

const SUMMARY_INCLUDE = {
	customer: { select: { name: true } },
	seller: { select: { fullName: true } },
	authorizedBy: { select: { fullName: true } },
} satisfies Prisma.SaleInclude;

const LIST_INCLUDE = {
	...SUMMARY_INCLUDE,
	_count: { select: { items: true } },
} satisfies Prisma.SaleInclude;

const DETAIL_INCLUDE = {
	...SUMMARY_INCLUDE,
	items: {
		include: {
			product: { select: { name: true, barcode: true } },
			warehouse: { select: { name: true } },
		},
		orderBy: { id: "asc" },
	},
} satisfies Prisma.SaleInclude;

type SummaryRow = Prisma.SaleGetPayload<{ include: typeof SUMMARY_INCLUDE }>;
type DetailRow = Prisma.SaleGetPayload<{ include: typeof DETAIL_INCLUDE }>;

/** Value of `InventoryMovement.referenceType` for movements written by a sale. */
const SALE_REFERENCE_TYPE = "SALE";

/** A validated, priced sale ready to be written. */
interface SaleDraft {
	header: {
		customerId: string;
		shippingAddress: string | null;
		subtotal: Prisma.Decimal;
		discountTotal: Prisma.Decimal;
		total: Prisma.Decimal;
	};
	items: {
		productId: string;
		warehouseId: string;
		quantity: number;
		unitPrice: Prisma.Decimal;
		unitDiscount: Prisma.Decimal;
		subtotal: Prisma.Decimal;
		warrantyMonths: number;
	}[];
	requiresAuthorization: boolean;
}

function money(value: Prisma.Decimal): string {
	return value.toFixed(2);
}

function can(actor: SaleActor, permission: PermissionKey): boolean {
	return actor.role
		? getPermissionsForRole(actor.role as UserRole).includes(permission)
		: false;
}

/** BR-SAL-10 / BR-SAL-08: a seller only sees (and edits) their own sales; ADMIN sees all. */
function seesSale(actor: SaleActor, sellerId: string): boolean {
	return (
		sellerId === actor.userId || can(actor, PERMISSION_KEYS.SALES_READ_ALL)
	);
}

function saleNotFound(id: string): NotFoundException {
	return new NotFoundException(`Venta con id "${id}" no encontrada.`);
}

function saleNotPending(): ConflictException {
	return new ConflictException(
		"La venta ya no está pendiente de autorización.",
	);
}

function insufficientStock(
	productName: string,
	warehouseName: string,
): ConflictException {
	return new ConflictException(
		`Existencias insuficientes de ${productName} en ${warehouseName}.`,
	);
}

function stockKey(line: { productId: string; warehouseId: string }): string {
	return `${line.productId}:${line.warehouseId}`;
}

@Injectable()
export class SalesService {
	constructor(private readonly prisma: PrismaService) {}

	private summary(row: SummaryRow, itemCount: number): SaleEntity {
		return {
			id: row.id,
			status: row.status,
			customerId: row.customerId,
			customerName: row.customer.name,
			sellerId: row.sellerId,
			sellerName: row.seller.fullName,
			subtotal: money(row.subtotal),
			discountTotal: money(row.discountTotal),
			total: money(row.total),
			shippingAddress: row.shippingAddress,
			authorizedById: row.authorizedById,
			authorizedByName: row.authorizedBy?.fullName ?? null,
			authorizedAt: row.authorizedAt,
			rejectionReason: row.rejectionReason,
			confirmedAt: row.confirmedAt,
			createdAt: row.createdAt,
			updatedAt: row.updatedAt,
			itemCount,
		};
	}

	private present(row: DetailRow): SaleWithItems {
		const reasons = authorizationReasons(row.items);
		return {
			...this.summary(row, row.items.length),
			items: row.items.map((item, i) => ({
				id: item.id,
				productId: item.productId,
				productName: item.product.name,
				productBarcode: item.product.barcode,
				warehouseId: item.warehouseId,
				warehouseName: item.warehouse.name,
				quantity: item.quantity,
				unitPrice: money(item.unitPrice),
				unitDiscount: money(item.unitDiscount),
				subtotal: money(item.subtotal),
				warrantyMonths: item.warrantyMonths,
				authorizationReason: reasons[i],
			})),
		};
	}

	/**
	 * BR-SAL-01/02/04/05: checks the customer, products, warehouses, discounts and
	 * current stock, and prices each line from the product.
	 */
	private async prepare(
		tx: Prisma.TransactionClient,
		dto: CreateSaleDto,
	): Promise<SaleDraft> {
		const keys = dto.items.map(stockKey);
		if (new Set(keys).size !== keys.length) {
			throw new BadRequestException(
				"Un producto aparece dos veces con la misma bodega. Usa una sola línea por producto y bodega.",
			);
		}

		const customer = await tx.customer.findUnique({
			where: { id: dto.customerId },
			select: { isActive: true },
		});
		if (!customer) {
			throw new NotFoundException(
				`Cliente con id "${dto.customerId}" no encontrado.`,
			);
		}
		if (!customer.isActive) {
			throw new BadRequestException(
				"El cliente está inactivo. Reactívalo o elige otro.",
			);
		}

		const productIds = [...new Set(dto.items.map((item) => item.productId))];
		const warehouseIds = [
			...new Set(dto.items.map((item) => item.warehouseId)),
		];
		const products = await tx.product.findMany({
			where: { id: { in: productIds } },
			select: {
				id: true,
				name: true,
				price: true,
				warrantyMonths: true,
				status: true,
			},
		});
		const warehouses = await tx.warehouse.findMany({
			where: { id: { in: warehouseIds } },
			select: { id: true, name: true },
		});
		const stocks = await tx.stock.findMany({
			where: {
				productId: { in: productIds },
				warehouseId: { in: warehouseIds },
			},
			select: { productId: true, warehouseId: true, quantity: true },
		});
		const productById = new Map(products.map((p) => [p.id, p]));
		const warehouseById = new Map(warehouses.map((w) => [w.id, w]));
		const stockByKey = new Map(stocks.map((s) => [stockKey(s), s.quantity]));

		const lines = dto.items.map((line) => {
			const product = productById.get(line.productId);
			if (!product) {
				throw new NotFoundException(
					`Producto con id "${line.productId}" no encontrado.`,
				);
			}
			if (!product.status) {
				throw new BadRequestException(
					`El producto "${product.name}" está inactivo y no se puede vender.`,
				);
			}
			const warehouse = warehouseById.get(line.warehouseId);
			if (!warehouse) {
				throw new NotFoundException(
					`Bodega con id "${line.warehouseId}" no encontrada.`,
				);
			}
			const unitDiscount = new Prisma.Decimal(line.unitDiscount ?? 0);
			if (unitDiscount.greaterThan(product.price)) {
				throw new BadRequestException(
					`El descuento de "${product.name}" no puede superar su precio (C$${money(product.price)}).`,
				);
			}
			// A missing Stock row means 0 units in that warehouse.
			if ((stockByKey.get(stockKey(line)) ?? 0) < line.quantity) {
				throw insufficientStock(product.name, warehouse.name);
			}
			return {
				productId: line.productId,
				warehouseId: line.warehouseId,
				quantity: line.quantity,
				unitPrice: product.price,
				unitDiscount,
				warrantyMonths: product.warrantyMonths,
			};
		});

		const totals = saleTotals(lines);
		return {
			header: {
				customerId: dto.customerId,
				shippingAddress: dto.shippingAddress?.trim() || null,
				subtotal: totals.subtotal,
				discountTotal: totals.discountTotal,
				total: totals.total,
			},
			items: lines.map((line, i) => ({
				...line,
				subtotal: totals.lineSubtotals[i],
			})),
			requiresAuthorization: requiresAuthorization(lines),
		};
	}

	/** S-04: a sale that needs authorization still confirms when the actor can authorize it. */
	private async confirmIfAllowed(
		tx: Prisma.TransactionClient,
		saleId: string,
		draft: SaleDraft,
		actor: SaleActor,
	): Promise<void> {
		if (
			draft.requiresAuthorization &&
			!can(actor, PERMISSION_KEYS.SALES_AUTHORIZE)
		) {
			return;
		}
		await this.confirmSale(tx, { id: saleId, items: draft.items }, actor);
	}

	/**
	 * BR-SAL-06/07: `PENDING_AUTHORIZATION` → `CONFIRMED` and the stock leaves its
	 * warehouses, all inside `tx` (RNF-6). The status change is conditional, so
	 * concurrent calls confirm a sale once and the others get 409. An actor with
	 * `sales:authorize` is stamped as the authorizer (S-04, approvals in T-012).
	 */
	async confirmSale(
		tx: Prisma.TransactionClient,
		sale: SaleToConfirm,
		actor: SaleActor,
	): Promise<void> {
		const now = new Date();
		const { count } = await tx.sale.updateMany({
			where: { id: sale.id, status: SaleStatus.PENDING_AUTHORIZATION },
			data: {
				status: SaleStatus.CONFIRMED,
				confirmedAt: now,
				...(can(actor, PERMISSION_KEYS.SALES_AUTHORIZE)
					? { authorizedById: actor.userId, authorizedAt: now }
					: {}),
			},
		});
		if (count === 0) throw saleNotPending();

		// One lock order for every sale, so two sales sharing stock rows cannot deadlock.
		const items = [...sale.items].sort((a, b) =>
			stockKey(a) < stockKey(b) ? -1 : 1,
		);
		for (const item of items) {
			// BR-INV-03: conditional decrement; another sale may have taken the units since the check.
			const [stock] = await tx.stock.updateManyAndReturn({
				where: {
					productId: item.productId,
					warehouseId: item.warehouseId,
					quantity: { gte: item.quantity },
				},
				data: { quantity: { decrement: item.quantity } },
				select: { quantity: true },
			});
			if (!stock) {
				const product = await tx.product.findUnique({
					where: { id: item.productId },
					select: { name: true },
				});
				const warehouse = await tx.warehouse.findUnique({
					where: { id: item.warehouseId },
					select: { name: true },
				});
				throw insufficientStock(
					product?.name ?? item.productId,
					warehouse?.name ?? item.warehouseId,
				);
			}

			// BR-INV-02: every stock change writes its movement in the same transaction.
			await tx.inventoryMovement.create({
				data: {
					productId: item.productId,
					warehouseId: item.warehouseId,
					type: MovementType.EXIT,
					quantity: item.quantity,
					previousQuantity: stock.quantity + item.quantity,
					newQuantity: stock.quantity,
					referenceType: SALE_REFERENCE_TYPE,
					referenceId: sale.id,
					userId: actor.userId,
				},
			});
		}
	}

	/** BR-SAL-06: registers a sale; it confirms now or waits in the authorization queue. */
	async create(dto: CreateSaleDto, actor: SaleActor): Promise<SaleWithItems> {
		const saleId = await this.prisma.$transaction(async (tx) => {
			const draft = await this.prepare(tx, dto);
			const sale = await tx.sale.create({
				data: {
					...draft.header,
					sellerId: actor.userId,
					status: SaleStatus.PENDING_AUTHORIZATION,
					items: { create: draft.items },
				},
				select: { id: true },
			});
			await this.confirmIfAllowed(tx, sale.id, draft, actor);
			return sale.id;
		});
		return this.findOne(saleId, actor);
	}

	/**
	 * BR-SAL-06/08: resubmits a rejected (`IN_PROGRESS`) sale with new lines or
	 * customer and evaluates BR-SAL-03 again. Only its seller or ADMIN.
	 */
	async update(
		id: string,
		dto: CreateSaleDto,
		actor: SaleActor,
	): Promise<SaleWithItems> {
		await this.prisma.$transaction(async (tx) => {
			const sale = await tx.sale.findUnique({
				where: { id },
				select: { sellerId: true, status: true },
			});
			if (!sale || !seesSale(actor, sale.sellerId)) throw saleNotFound(id);
			if (sale.status !== SaleStatus.IN_PROGRESS) {
				throw new ConflictException(
					"Solo se puede corregir una venta rechazada (en registro).",
				);
			}

			const draft = await this.prepare(tx, dto);
			// Conditional, so a concurrent resubmission of the same sale gets 409.
			const { count } = await tx.sale.updateMany({
				where: { id, status: SaleStatus.IN_PROGRESS },
				data: {
					...draft.header,
					status: SaleStatus.PENDING_AUTHORIZATION,
					rejectionReason: null,
				},
			});
			if (count === 0) {
				throw new ConflictException(
					"La venta cambió de estado mientras se corregía.",
				);
			}
			await tx.saleItem.deleteMany({ where: { saleId: id } });
			await tx.saleItem.createMany({
				data: draft.items.map((item) => ({ ...item, saleId: id })),
			});
			await this.confirmIfAllowed(tx, id, draft, actor);
		});
		return this.findOne(id, actor);
	}

	/**
	 * BR-SAL-06/07: approves a pending sale. `confirmSale` changes the status only
	 * from `PENDING_AUTHORIZATION`, so a second approval gets 409, and a line
	 * without stock gives 409 and rolls back, leaving the sale pending.
	 */
	async authorize(id: string, actor: SaleActor): Promise<SaleWithItems> {
		await this.prisma.$transaction(async (tx) => {
			const sale = await tx.sale.findUnique({
				where: { id },
				select: {
					items: {
						select: { productId: true, warehouseId: true, quantity: true },
					},
				},
			});
			if (!sale) throw saleNotFound(id);
			await this.confirmSale(tx, { id, items: sale.items }, actor);
		});
		return this.findOne(id, actor);
	}

	/** BR-SAL-06: a rejected sale goes back to its seller (`IN_PROGRESS`) with the reason. */
	async reject(
		id: string,
		reason: string,
		actor: SaleActor,
	): Promise<SaleWithItems> {
		// Conditional, so it cannot undo a concurrent approval.
		const { count } = await this.prisma.sale.updateMany({
			where: { id, status: SaleStatus.PENDING_AUTHORIZATION },
			data: { status: SaleStatus.IN_PROGRESS, rejectionReason: reason },
		});
		if (count === 0) {
			const exists = await this.prisma.sale.count({ where: { id } });
			throw exists ? saleNotPending() : saleNotFound(id);
		}
		return this.findOne(id, actor);
	}

	/** D-05: the authorization queue, oldest first, each line with its BR-SAL-03 reason. */
	async findPendingAuthorization(query: {
		page?: number;
		limit?: number;
	}): Promise<PaginatedResult<SaleWithItems>> {
		const page = Math.max(1, query.page ?? 1);
		const limit = Math.min(100, Math.max(1, query.limit ?? 10));
		const where = { status: SaleStatus.PENDING_AUTHORIZATION };

		const [rows, total] = await Promise.all([
			this.prisma.sale.findMany({
				where,
				skip: (page - 1) * limit,
				take: limit,
				orderBy: [{ createdAt: "asc" }, { id: "asc" }],
				include: DETAIL_INCLUDE,
			}),
			this.prisma.sale.count({ where }),
		]);

		return {
			data: rows.map((row) => this.present(row)),
			total,
			page,
			limit,
			totalPages: Math.ceil(total / limit),
		};
	}

	async findAll(
		filters: SaleFilters,
		actor: SaleActor,
	): Promise<PaginatedResult<SaleEntity>> {
		const page = Math.max(1, filters.page ?? 1);
		const limit = Math.min(100, Math.max(1, filters.limit ?? 10));

		const where: Prisma.SaleWhereInput = {
			customerId: filters.customerId,
			status: filters.status,
			// BR-SAL-10: without `sales:read-all` the seller filter is always the actor.
			sellerId: can(actor, PERMISSION_KEYS.SALES_READ_ALL)
				? filters.sellerId
				: actor.userId,
		};
		if (filters.from || filters.to) {
			where.createdAt = businessDayRange(filters.from, filters.to);
		}

		const [rows, total] = await Promise.all([
			this.prisma.sale.findMany({
				where,
				skip: (page - 1) * limit,
				take: limit,
				orderBy: { createdAt: "desc" },
				include: LIST_INCLUDE,
			}),
			this.prisma.sale.count({ where }),
		]);

		return {
			data: rows.map((row) => this.summary(row, row._count.items)),
			total,
			page,
			limit,
			totalPages: Math.ceil(total / limit),
		};
	}

	async findOne(id: string, actor: SaleActor): Promise<SaleWithItems> {
		const row = await this.prisma.sale.findUnique({
			where: { id },
			include: DETAIL_INCLUDE,
		});
		if (!row || !seesSale(actor, row.sellerId)) throw saleNotFound(id);
		return this.present(row);
	}
}
