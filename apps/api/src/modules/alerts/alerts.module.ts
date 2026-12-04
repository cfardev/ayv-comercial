import { Module } from "@nestjs/common";
import { AuthModule } from "../../auth/auth.module.js";
import { InventoryStockModule } from "../inventory-stock/inventory-stock.module.js";
import { AlertsController } from "./alerts.controller.js";
import { AlertsService } from "./alerts.service.js";

@Module({
	imports: [AuthModule, InventoryStockModule],
	controllers: [AlertsController],
	providers: [AlertsService],
})
export class AlertsModule {}
