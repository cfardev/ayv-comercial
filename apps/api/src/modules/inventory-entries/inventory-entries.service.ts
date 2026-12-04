import { Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "../../../generated/prisma/client.js";
import { PrismaService } from "../../common/prisma/prisma.service.js";
import type {
	InventoryEntryEntity,
	InventoryEntryItemEntity,
} from "./entities/inventory-entry.entity.js";
import type {
	InventoryEntryFilters,
	InventoryEntryWithItems,
	PaginatedResult,
} from "./interfaces/inventory-entry-filters.interface.js";

const ENTRY_INCLUDE = {
	supplier: true,
	warehouse: true,
	createdBy: true,
} satisfies Prisma.InventoryEntryInclude;

// TODO(T-010): POST /inventory-entries (stock upsert, movements, cost) and cost visibility.
@Injectable()
export class InventoryEntriesService {
	constructor(private readonly prisma: PrismaService) {}

	private toItemEntity(
		item: Prisma.InventoryEntryItemGetPayload<{ include: { product: true } }>,
	): InventoryEntryItemEntity {
		return {
			id: item.id,
			productId: item.productId,
			productName: item.product.name,
			productBarcode: item.product.barcode,
			quantity: item.quantity,
		};
	}

	private toListEntity(
		row: Prisma.InventoryEntryGetPayload<{ include: typeof ENTRY_INCLUDE }>,
	): InventoryEntryEntity {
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
			items: [],
		};
	}

	private buildWhere(
		filters: InventoryEntryFilters,
	): Prisma.InventoryEntryWhereInput {
		const where: Prisma.InventoryEntryWhereInput = {};

		if (filters.search?.trim()) {
			const term = filters.search.trim();
			where.supplier = { name: { contains: term, mode: "insensitive" } };
		}

		if (filters.fromDate || filters.toDate) {
			where.entryDate = {
				...(filters.fromDate ? { gte: new Date(filters.fromDate) } : {}),
				...(filters.toDate ? { lte: new Date(filters.toDate) } : {}),
			};
		}

		return where;
	}

	async findAll(
		filters: InventoryEntryFilters,
	): Promise<PaginatedResult<InventoryEntryEntity>> {
		const page = Math.max(1, filters.page ?? 1);
		const limit = Math.min(100, Math.max(1, filters.limit ?? 20));
		const skip = (page - 1) * limit;
		const where = this.buildWhere(filters);

		const [rows, total] = await Promise.all([
			this.prisma.inventoryEntry.findMany({
				where,
				skip,
				take: limit,
				orderBy: { createdAt: "desc" },
				include: ENTRY_INCLUDE,
			}),
			this.prisma.inventoryEntry.count({ where }),
		]);

		return {
			data: rows.map((row) => this.toListEntity(row)),
			total,
			page,
			limit,
			totalPages: Math.ceil(total / limit),
		};
	}

	async findOne(id: string): Promise<InventoryEntryWithItems> {
		const row = await this.prisma.inventoryEntry.findUnique({
			where: { id },
			include: { ...ENTRY_INCLUDE, items: { include: { product: true } } },
		});

		if (!row) {
			throw new NotFoundException(`Inventory entry with id "${id}" not found.`);
		}

		return {
			...this.toListEntity(row),
			items: row.items.map((item) => this.toItemEntity(item)),
		};
	}
}
