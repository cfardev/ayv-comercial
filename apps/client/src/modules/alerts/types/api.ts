/** A product–warehouse pair in alert: active product, threshold > 0 and quantity ≤ threshold. */
export interface LowStockAlert {
	productId: string;
	barcode: string;
	productName: string;
	brandName: string;
	warehouseId: string;
	warehouseName: string;
	quantity: number;
	lowStockThreshold: number;
	status: "OUT" | "LOW";
}

/** Product whose threshold the dialog edits. */
export interface ThresholdTarget {
	id: string;
	name: string;
	lowStockThreshold: number;
}
