import {
	BadRequestException,
	Injectable,
	NotFoundException,
} from "@nestjs/common";
import { MovementType, Prisma } from "../../../generated/prisma/client.js";
import { PERMISSION_KEYS } from "../../auth/permissions/permission-keys.js";
import { PrismaService } from "../../common/prisma/prisma.service.js";
import { canViewCost } from "../../common/utils/cost-visibility.js";
import type { CreateInventoryEntryDto } from "./dto/create-inventory-entry.dto.js";
import type {
	CostHistoryEntity,
	InventoryEntryEntity,
} from "./entities/inventory-entry.entity.js";
import type {
	InventoryEntryFilters,
	InventoryEntryWithItems,
	PaginatedResult,
} from "./interfaces/inventory-entry-filters.interface.js";

const ENTRY_INCLUDE = {
	supplier: { select: { name: true } },
	warehouse: { select: { name: true } },
	createdBy: { select: { fullName: true } },
	items: {
		include: { product: { select: { name: true, barcode: true } } },
		orderBy: { id: "asc" },
	},
} satisfies Prisma.InventoryEntryInclude;

type EntryRow = Prisma.InventoryEntryGetPayload<{
	include: typeof ENTRY_INCLUDE;
}>;

/** Value of `InventoryMovement.referenceType` for movements written by an entry. */
const ENTRY_REFERENCE_TYPE = "INVENTORY_ENTRY";

/** Money goes out as a string with 2 decimals (04-conventions). */
function money(value: Prisma.Decimal): string {
	return value.toFixed(2);
}

function showCost(role: string | undefined): boolean {
	return canViewCost(role, PERMISSION_KEYS.INVENTORY_ENTRIES_COST_HISTORY);
}

@Injectable()
export class InventoryEntriesService {
	constructor(private readonly prisma: PrismaService) {}

	/** API view of an entry; cost fields only with `inventory-entries:cost-history` (RNF-5, S-06). */
	private present(row: EntryRow, withCost: boolean): InventoryEntryWithItems {
		const totalCost = row.items.reduce(
			(sum, item) => sum.plus(item.unitCost.times(item.quantity)),
			new Prisma.Decimal(0),
		);
		return {
			id: row.id,
			supplierId: row.supplierId,
			supplierName: row.supplier.name,
			warehouseId: row.warehouseId,
			warehouseName: row.warehouse.name,
			entryDate: row.entryDate,
			notes: row.notes,
			createdById: row.createdById,
			creatorName: row.createdBy.fullName,
			createdAt: row.createdAt,
			itemCount: row.items.length,
			totalQuantity: row.items.reduce((sum, item) => sum + item.quantity, 0),
			...(withCost ? { totalCost: money(totalCost) } : {}),
			items: row.items.map((item) => ({
				id: item.id,
				productId: item.productId,
				productName: item.product.name,
				productBarcode: item.product.barcode,
				quantity: item.quantity,
				...(withCost ? { unitCost: money(item.unitCost) } : {}),
			})),
		};
	}

	private buildWhere(
		filters: InventoryEntryFilters,
	): Prisma.InventoryEntryWhereInput {
		const where: Prisma.InventoryEntryWhereInput = {};
		if (filters.supplierId) where.supplierId = filters.supplierId;
		if (filters.warehouseId) where.warehouseId = filters.warehouseId;
		if (filters.productId) {
			where.items = { some: { productId: filters.productId } };
		}
		if (filters.fromDate || filters.toDate) {
			const range: Prisma.DateTimeFilter = {};
			if (filters.fromDate) range.gte = new Date(filters.fromDate);
			if (filters.toDate) {
				// Whole UTC end day; `YYYY-MM-DD` parses as UTC and the client stores entries at local noon.
				const end = new Date(filters.toDate);
				end.setUTCHours(23, 59, 59, 999);
				range.lte = end;
			}
			where.entryDate = range;
		}
		return where;
	}

	/** BR-INV-05: active supplier, existing warehouse and active products. */
	private async assertReferences(
		tx: Prisma.TransactionClient,
		dto: CreateInventoryEntryDto,
		productIds: string[],
	): Promise<void> {
		const supplier = await tx.supplier.findUnique({
			where: { id: dto.supplierId },
			select: { status: true },
		});
		if (!supplier) {
			throw new NotFoundException(
				`Proveedor con id "${dto.supplierId}" no encontrado.`,
			);
		}
		if (!supplier.status) {
			throw new BadRequestException(
				"El proveedor está inactivo. Reactívalo o elige otro.",
			);
		}

		const warehouse = await tx.warehouse.findUnique({
			where: { id: dto.warehouseId },
			select: { id: true },
		});
		if (!warehouse) {
			throw new NotFoundException(
				`Bodega con id "${dto.warehouseId}" no encontrada.`,
			);
		}

		const products = await tx.product.findMany({
			where: { id: { in: productIds } },
			select: { id: true, name: true, status: true },
		});
		const byId = new Map(products.map((p) => [p.id, p]));
		for (const id of productIds) {
			const product = byId.get(id);
			if (!product) {
				throw new NotFoundException(`Producto con id "${id}" no encontrado.`);
			}
			if (!product.status) {
				throw new BadRequestException(
					`El producto "${product.name}" está inactivo y no puede recibir entradas.`,
				);
			}
		}
	}

	async findAll(
		filters: InventoryEntryFilters,
		role: string | undefined,
	): Promise<PaginatedResult<InventoryEntryEntity>> {
		const page = Math.max(1, filters.page ?? 1);
		const limit = Math.min(100, Math.max(1, filters.limit ?? 10));
		const where = this.buildWhere(filters);
		const withCost = showCost(role);

		const [rows, total] = await Promise.all([
			this.prisma.inventoryEntry.findMany({
				where,
				skip: (page - 1) * limit,
				take: limit,
				orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }],
				include: ENTRY_INCLUDE,
			}),
			this.prisma.inventoryEntry.count({ where }),
		]);

		return {
			data: rows.map((row) => {
				const { items: _items, ...entry } = this.present(row, withCost);
				return entry;
			}),
			total,
			page,
			limit,
			totalPages: Math.ceil(total / limit),
		};
	}

	async findOne(
		id: string,
		role: string | undefined,
	): Promise<InventoryEntryWithItems> {
		const row = await this.prisma.inventoryEntry.findUnique({
			where: { id },
			include: ENTRY_INCLUDE,
		});
		if (!row) {
			throw new NotFoundException(`Entrada con id "${id}" no encontrada.`);
		}
		return this.present(row, showCost(role));
	}

	/**
	 * Registers a purchase in one transaction (RNF-6): the entry and its lines,
	 * `Stock` += quantity, one `ENTRY` movement per line and `Product.cost`.
	 * A product may appear in only one line; repeated products are rejected.
	 */
	async create(
		dto: CreateInventoryEntryDto,
		actorId: string,
		role: string | undefined,
	): Promise<InventoryEntryWithItems> {
		const productIds = dto.items.map((item) => item.productId);
		if (new Set(productIds).size !== productIds.length) {
			throw new BadRequestException(
				"Un producto aparece en más de una línea. Usa una sola línea por producto.",
			);
		}

		const entryId = await this.prisma.$transaction(async (tx) => {
			await this.assertReferences(tx, dto, productIds);

			const entry = await tx.inventoryEntry.create({
				data: {
					supplierId: dto.supplierId,
					warehouseId: dto.warehouseId,
					...(dto.entryDate ? { entryDate: new Date(dto.entryDate) } : {}),
					notes: dto.notes?.trim() || null,
					createdById: actorId,
					items: {
						create: dto.items.map((item) => ({
							productId: item.productId,
							quantity: item.quantity,
							unitCost: new Prisma.Decimal(item.unitCost),
						})),
					},
				},
				select: { id: true },
			});

			for (const item of dto.items) {
				// BR-INV-01/05: entries only add stock; the row is created if missing.
				// The increment is atomic, so the previous quantity is new − quantity.
				const stock = await tx.stock.upsert({
					where: {
						productId_warehouseId: {
							productId: item.productId,
							warehouseId: dto.warehouseId,
						},
					},
					create: {
						productId: item.productId,
						warehouseId: dto.warehouseId,
						quantity: item.quantity,
					},
					update: { quantity: { increment: item.quantity } },
					select: { quantity: true },
				});

				// BR-INV-02: every stock change writes its movement in the same transaction.
				await tx.inventoryMovement.create({
					data: {
						productId: item.productId,
						warehouseId: dto.warehouseId,
						type: MovementType.ENTRY,
						quantity: item.quantity,
						previousQuantity: stock.quantity - item.quantity,
						newQuantity: stock.quantity,
						referenceType: ENTRY_REFERENCE_TYPE,
						referenceId: entry.id,
						userId: actorId,
					},
				});

				// BR-INV-04: the last purchase cost becomes the reference cost.
				await tx.product.update({
					where: { id: item.productId },
					data: { cost: new Prisma.Decimal(item.unitCost) },
				});
			}

			return entry.id;
		});

		return this.findOne(entryId, role);
	}

	/** Every purchase of a product, newest first. Only for `inventory-entries:cost-history`. */
	async findCostHistory(productId: string): Promise<CostHistoryEntity[]> {
		const product = await this.prisma.product.findUnique({
			where: { id: productId },
			select: { id: true },
		});
		if (!product) {
			throw new NotFoundException(
				`Producto con id "${productId}" no encontrado.`,
			);
		}

		const rows = await this.prisma.inventoryEntryItem.findMany({
			where: { productId },
			orderBy: [
				{ entry: { entryDate: "desc" } },
				{ entry: { createdAt: "desc" } },
			],
			include: {
				entry: {
					select: {
						id: true,
						entryDate: true,
						supplier: { select: { name: true } },
						warehouse: { select: { name: true } },
					},
				},
			},
		});

		return rows.map((row) => ({
			entryId: row.entry.id,
			entryDate: row.entry.entryDate,
			supplierName: row.entry.supplier.name,
			warehouseName: row.entry.warehouse.name,
			quantity: row.quantity,
			unitCost: money(row.unitCost),
		}));
	}
}
