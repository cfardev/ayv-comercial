import { Controller, Get, Param, Query, UseGuards } from "@nestjs/common";
import { RequirePermissions } from "../../auth/decorators/require-permissions.decorator.js";
import { PermissionsGuard } from "../../auth/guards/permissions.guard.js";
import { PERMISSION_KEYS } from "../../auth/permissions/permission-keys.js";
import { ListStockDto } from "./dto/index.js";
import type { StockEntity } from "./entities/stock.entity.js";
import type { PaginatedResult } from "./interfaces/stock-filters.interface.js";
import { InventoryStockService } from "./inventory-stock.service.js";

@Controller("stock")
@UseGuards(PermissionsGuard)
export class InventoryStockController {
	constructor(private readonly stockService: InventoryStockService) {}

	@Get()
	@RequirePermissions(PERMISSION_KEYS.STOCK_READ)
	findAll(@Query() query: ListStockDto): Promise<PaginatedResult<StockEntity>> {
		return this.stockService.findAll({
			search: query.search,
			stockStatus: query.stockStatus,
			warehouseId: query.warehouseId,
			page: query.page ? Number(query.page) : undefined,
			limit: query.limit ? Number(query.limit) : undefined,
		});
	}

	@Get(":productId")
	@RequirePermissions(PERMISSION_KEYS.STOCK_READ)
	findOne(@Param("productId") productId: string): Promise<StockEntity> {
		return this.stockService.findOne(productId);
	}
}
