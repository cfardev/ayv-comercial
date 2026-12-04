export type StockStatus = "AVAILABLE" | "LOW" | "OUT";

export type StockStatusFilter = "available" | "low" | "out";

export interface WarehouseStock {
	warehouseId: string;
	warehouseName: string;
	quantity: number;
	status: StockStatus;
}

/** Stock view of an active product; never carries cost. */
export interface StockItem {
	id: string;
	barcode: string;
	name: string;
	brandName: string;
	price: string;
	warrantyMonths: number;
	/** One entry per warehouse, same order for every item. */
	stocks: WarehouseStock[];
	stockTotal: number;
}

export interface Warehouse {
	id: string;
	name: string;
	location: string | null;
}

export interface StockFilters {
	search?: string;
	stockStatus?: StockStatusFilter;
	warehouseId?: string;
	page?: number;
	limit?: number;
}

export interface PaginatedResponse<T> {
	data: T[];
	total: number;
	page: number;
	limit: number;
	totalPages: number;
}
