import {
	Body,
	Controller,
	Get,
	Param,
	Post,
	Query,
	Req,
	UseGuards,
} from "@nestjs/common";
import type { Request } from "express";
import { RequirePermissions } from "../../auth/decorators/require-permissions.decorator.js";
import { PermissionsGuard } from "../../auth/guards/permissions.guard.js";
import { PERMISSION_KEYS } from "../../auth/permissions/permission-keys.js";
import {
	CreateInventoryEntryDto,
	ListInventoryEntriesDto,
} from "./dto/index.js";
import type {
	CostHistoryEntity,
	InventoryEntryEntity,
} from "./entities/inventory-entry.entity.js";
import type {
	InventoryEntryWithItems,
	PaginatedResult,
} from "./interfaces/inventory-entry-filters.interface.js";
import { InventoryEntriesService } from "./inventory-entries.service.js";

interface AuthenticatedRequest extends Request {
	user: {
		userId: string;
		roleSlug: string;
	};
}

@Controller("inventory-entries")
@UseGuards(PermissionsGuard)
export class InventoryEntriesController {
	constructor(
		private readonly inventoryEntriesService: InventoryEntriesService,
	) {}

	@Get()
	@RequirePermissions(PERMISSION_KEYS.INVENTORY_ENTRIES_READ)
	async findAll(
		@Query() query: ListInventoryEntriesDto,
		@Req() req: AuthenticatedRequest,
	): Promise<PaginatedResult<InventoryEntryEntity>> {
		return this.inventoryEntriesService.findAll(
			{
				supplierId: query.supplierId,
				warehouseId: query.warehouseId,
				productId: query.productId,
				fromDate: query.fromDate,
				toDate: query.toDate,
				page: query.page ? Number(query.page) : undefined,
				limit: query.limit ? Number(query.limit) : undefined,
			},
			req.user.roleSlug,
		);
	}

	@Get("cost-history/:productId")
	@RequirePermissions(PERMISSION_KEYS.INVENTORY_ENTRIES_COST_HISTORY)
	async findCostHistory(
		@Param("productId") productId: string,
	): Promise<CostHistoryEntity[]> {
		return this.inventoryEntriesService.findCostHistory(productId);
	}

	@Get(":id")
	@RequirePermissions(PERMISSION_KEYS.INVENTORY_ENTRIES_READ)
	async findOne(
		@Param("id") id: string,
		@Req() req: AuthenticatedRequest,
	): Promise<InventoryEntryWithItems> {
		return this.inventoryEntriesService.findOne(id, req.user.roleSlug);
	}

	@Post()
	@RequirePermissions(PERMISSION_KEYS.INVENTORY_ENTRIES_CREATE)
	async create(
		@Body() dto: CreateInventoryEntryDto,
		@Req() req: AuthenticatedRequest,
	): Promise<InventoryEntryWithItems> {
		return this.inventoryEntriesService.create(
			dto,
			req.user.userId,
			req.user.roleSlug,
		);
	}
}
