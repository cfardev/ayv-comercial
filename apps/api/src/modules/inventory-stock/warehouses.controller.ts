import { Controller, Get, UseGuards } from "@nestjs/common";
import { RequirePermissions } from "../../auth/decorators/require-permissions.decorator.js";
import { PermissionsGuard } from "../../auth/guards/permissions.guard.js";
import { PERMISSION_KEYS } from "../../auth/permissions/permission-keys.js";
import type { WarehouseEntity } from "./entities/stock.entity.js";
import { InventoryStockService } from "./inventory-stock.service.js";

@Controller("warehouses")
@UseGuards(PermissionsGuard)
export class WarehousesController {
	constructor(private readonly stockService: InventoryStockService) {}

	@Get()
	@RequirePermissions(PERMISSION_KEYS.STOCK_READ)
	findAll(): Promise<WarehouseEntity[]> {
		return this.stockService.listWarehouses();
	}
}
