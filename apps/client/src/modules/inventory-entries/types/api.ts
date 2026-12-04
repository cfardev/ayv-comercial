/** `unitCost` and `totalCost` come only with `inventory-entries:cost-history` (ADMIN). */
export interface InventoryEntryItem {
	id: string;
	productId: string;
	productName: string;
	productBarcode: string;
	quantity: number;
	unitCost?: string;
}

export interface InventoryEntry {
	id: string;
	supplierId: string;
	supplierName: string;
	warehouseId: string;
	warehouseName: string;
	entryDate: string;
	notes: string | null;
	createdById: string;
	creatorName: string;
	createdAt: string;
	itemCount: number;
	totalQuantity: number;
	totalCost?: string;
	items?: InventoryEntryItem[];
}

export interface CostHistoryRow {
	entryId: string;
	entryDate: string;
	supplierName: string;
	warehouseName: string;
	quantity: number;
	unitCost: string;
}

export interface InventoryEntryFilters {
	supplierId?: string;
	warehouseId?: string;
	productId?: string;
	fromDate?: string;
	toDate?: string;
	page?: number;
	limit?: number;
}

export interface CreateInventoryEntryPayload {
	supplierId: string;
	warehouseId: string;
	entryDate?: string;
	notes?: string;
	items: { productId: string; quantity: number; unitCost: number }[];
}

export interface PaginatedResponse<T> {
	data: T[];
	total: number;
	page: number;
	limit: number;
	totalPages: number;
}
