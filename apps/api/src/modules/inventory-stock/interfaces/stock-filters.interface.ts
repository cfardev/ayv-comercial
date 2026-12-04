/** Status of a product in one warehouse, derived at query time. */
export type StockStatus = "AVAILABLE" | "LOW" | "OUT";

export const STOCK_STATUS_FILTERS = ["available", "low", "out"] as const;

export type StockStatusFilter = (typeof STOCK_STATUS_FILTERS)[number];

export interface StockFilters {
	/** Matches product name, brand name or barcode. */
	search?: string;
	/** Products with at least one warehouse in this status. */
	stockStatus?: StockStatusFilter;
	/** Limits the `stockStatus` filter to this warehouse. */
	warehouseId?: string;
	page?: number;
	limit?: number;
}

export interface PaginatedResult<T> {
	data: T[];
	total: number;
	page: number;
	limit: number;
	totalPages: number;
}
