import { Controller, Get, UseGuards } from "@nestjs/common";
import { RequirePermissions } from "../../auth/decorators/require-permissions.decorator.js";
import { PermissionsGuard } from "../../auth/guards/permissions.guard.js";
import { PERMISSION_KEYS } from "../../auth/permissions/permission-keys.js";
import { AlertsService } from "./alerts.service.js";
import type { LowStockAlertEntity } from "./entities/low-stock-alert.entity.js";

@Controller("alerts")
@UseGuards(PermissionsGuard)
export class AlertsController {
	constructor(private readonly alertsService: AlertsService) {}

	@Get("low-stock")
	@RequirePermissions(PERMISSION_KEYS.ALERTS_READ)
	findLowStock(): Promise<LowStockAlertEntity[]> {
		return this.alertsService.findLowStock();
	}

	@Get("low-stock/count")
	@RequirePermissions(PERMISSION_KEYS.ALERTS_READ)
	countLowStock(): Promise<{ count: number }> {
		return this.alertsService.countLowStock();
	}
}
