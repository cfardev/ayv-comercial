import type { StockStatus } from "../../inventory-stock/interfaces/stock-filters.interface.js";

/** A product–warehouse pair in alert (BR-ALR-01). Never carries `cost`. */
export class LowStockAlertEntity {
	productId!: string;
	barcode!: string;
	productName!: string;
	brandName!: string;
	warehouseId!: string;
	warehouseName!: string;
	quantity!: number;
	lowStockThreshold!: number;
	/** OUT at 0 units, LOW otherwise. */
	status!: Exclude<StockStatus, "AVAILABLE">;
}
