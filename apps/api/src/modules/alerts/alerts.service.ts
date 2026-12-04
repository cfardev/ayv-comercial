import { Injectable } from "@nestjs/common";
import type { Prisma } from "../../../generated/prisma/client.js";
import { PrismaService } from "../../common/prisma/prisma.service.js";
import {
	InventoryStockService,
	stockStatus,
} from "../inventory-stock/inventory-stock.service.js";
import type { LowStockAlertEntity } from "./entities/low-stock-alert.entity.js";

const ALERT_PRODUCT_SELECT = {
	id: true,
	barcode: true,
	name: true,
	lowStockThreshold: true,
	brand: { select: { name: true } },
	stocks: { select: { warehouseId: true, quantity: true } },
} satisfies Prisma.ProductSelect;

@Injectable()
export class AlertsService {
	constructor(
		private readonly prisma: PrismaService,
		private readonly stock: InventoryStockService,
	) {}

	/**
	 * BR-ALR-01, computed from current stock on every call (D-08): one alert per
	 * warehouse where an active product with a threshold has quantity ≤ threshold.
	 * Lowest quantity first.
	 */
	async findLowStock(): Promise<LowStockAlertEntity[]> {
		const [products, warehouses] = await Promise.all([
			this.prisma.product.findMany({
				where: { status: true, lowStockThreshold: { gt: 0 } },
				select: ALERT_PRODUCT_SELECT,
			}),
			this.stock.listWarehouses(),
		]);

		const alerts: LowStockAlertEntity[] = [];
		for (const product of products) {
			const quantityByWarehouse = new Map(
				product.stocks.map((s) => [s.warehouseId, s.quantity]),
			);
			for (const warehouse of warehouses) {
				// A missing `Stock` row counts as 0, as in the stock query.
				const quantity = quantityByWarehouse.get(warehouse.id) ?? 0;
				// With threshold > 0, OUT and LOW are exactly quantity ≤ threshold.
				const status = stockStatus(quantity, product.lowStockThreshold);
				if (status === "AVAILABLE") continue;
				alerts.push({
					productId: product.id,
					barcode: product.barcode,
					productName: product.name,
					brandName: product.brand.name,
					warehouseId: warehouse.id,
					warehouseName: warehouse.name,
					quantity,
					lowStockThreshold: product.lowStockThreshold,
					status,
				});
			}
		}

		return alerts.sort(
			(a, b) =>
				a.quantity - b.quantity ||
				a.productName.localeCompare(b.productName, "es") ||
				a.warehouseName.localeCompare(b.warehouseName, "es"),
		);
	}

	async countLowStock(): Promise<{ count: number }> {
		// shortcut: counts in memory over every product with a threshold; move to a SQL COUNT if the catalog grows past ~10 000 products.
		const alerts = await this.findLowStock();
		return { count: alerts.length };
	}
}
