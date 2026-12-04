import { Injectable } from "@nestjs/common";
import type { Prisma } from "../../../generated/prisma/client.js";
import { PrismaService } from "../../common/prisma/prisma.service.js";
import { businessDayRange } from "../../common/utils/business-day.js";
import type {
	InventoryMovementEntity,
	MovementUserEntity,
} from "./entities/inventory-movement.entity.js";
import type {
	InventoryMovementFilters,
	PaginatedResult,
} from "./interfaces/inventory-movement-filters.interface.js";

const VALID_SORT_COLUMNS = new Set(["createdAt", "productName", "quantity"]);

const MOVEMENT_SELECT = {
	id: true,
	productId: true,
	warehouseId: true,
	type: true,
	quantity: true,
	previousQuantity: true,
	newQuantity: true,
	referenceId: true,
	referenceType: true,
	userId: true,
	createdAt: true,
	product: { select: { barcode: true, name: true } },
	warehouse: { select: { name: true } },
	user: { select: { fullName: true } },
} satisfies Prisma.InventoryMovementSelect;

type MovementRow = Prisma.InventoryMovementGetPayload<{
	select: typeof MOVEMENT_SELECT;
}>;

@Injectable()
export class InventoryMovementsService {
	constructor(private readonly prisma: PrismaService) {}

	private toEntity({
		product,
		warehouse,
		user,
		...row
	}: MovementRow): InventoryMovementEntity {
		return {
			...row,
			referenceType:
				row.referenceType as InventoryMovementEntity["referenceType"],
			productCode: product.barcode,
			productName: product.name,
			warehouseName: warehouse.name,
			userFullName: user.fullName,
		};
	}

	private buildWhere(
		filters: InventoryMovementFilters,
	): Prisma.InventoryMovementWhereInput {
		const where: Prisma.InventoryMovementWhereInput = {};

		if (filters.movementType) where.type = filters.movementType;
		if (filters.productId) where.productId = filters.productId;
		if (filters.warehouseId) where.warehouseId = filters.warehouseId;
		if (filters.createdBy) where.userId = filters.createdBy;
		if (filters.startDate || filters.endDate) {
			where.createdAt = businessDayRange(filters.startDate, filters.endDate);
		}
		if (filters.includeInactiveProducts !== true) {
			// Default: only show movements for active products
			where.product = { status: true };
		}

		return where;
	}

	private buildOrderBy(
		filters: InventoryMovementFilters,
	): Prisma.InventoryMovementOrderByWithRelationInput {
		const sortBy = filters.sortBy ?? "createdAt";
		const direction = filters.sortOrder === "asc" ? "asc" : "desc";

		if (!VALID_SORT_COLUMNS.has(sortBy)) return { createdAt: "desc" };
		if (sortBy === "productName") return { product: { name: direction } };
		return { [sortBy]: direction };
	}

	async findAll(
		filters: InventoryMovementFilters,
		actorId: string,
	): Promise<PaginatedResult<InventoryMovementEntity>> {
		const page = Math.max(1, filters.page ?? 1);
		const limit = Math.min(100, Math.max(1, filters.limit ?? 10));
		const where = this.buildWhere(filters);

		const [rows, total] = await Promise.all([
			this.prisma.inventoryMovement.findMany({
				where,
				skip: (page - 1) * limit,
				take: limit,
				orderBy: this.buildOrderBy(filters),
				select: MOVEMENT_SELECT,
			}),
			this.prisma.inventoryMovement.count({ where }),
		]);

		await this.prisma.userAuditLog.create({
			data: {
				userId: actorId,
				actorId,
				action: "INVENTORY_MOVEMENTS_LIST",
				details: {
					filters: {
						movementType: filters.movementType,
						startDate: filters.startDate,
						endDate: filters.endDate,
						productId: filters.productId,
						warehouseId: filters.warehouseId,
						createdBy: filters.createdBy,
					},
					total,
					page,
					limit,
				},
			},
		});

		return {
			data: rows.map((row) => this.toEntity(row)),
			total,
			page,
			limit,
			totalPages: Math.ceil(total / limit),
		};
	}

	/** Users who wrote at least one movement: the options of the kardex user filter. */
	findMovementUsers(): Promise<MovementUserEntity[]> {
		return this.prisma.user.findMany({
			where: { inventoryMovements: { some: {} } },
			select: { id: true, fullName: true },
			orderBy: { fullName: "asc" },
		});
	}
}
