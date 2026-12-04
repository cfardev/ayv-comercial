import type { StockStatus } from "../interfaces/stock-filters.interface.js";

/** Quantity of the product in one warehouse; 0 when no `Stock` row exists. */
export interface WarehouseStockEntity {
	warehouseId: string;
	warehouseName: string;
	quantity: number;
	status: StockStatus;
}

/** Stock view of an active product. Never carries `cost` (RNF-5). */
export class StockEntity {
	/** Product id. */
	id!: string;
	barcode!: string;
	name!: string;
	brandName!: string;
	price!: string;
	warrantyMonths!: number;
	/** One entry per warehouse, ordered by warehouse name. */
	stocks!: WarehouseStockEntity[];
	stockTotal!: number;
}

export class WarehouseEntity {
	id!: string;
	name!: string;
	location!: string | null;
}
