/** Cost fields (`unitCost`, `totalCost`) are present only with `inventory-entries:cost-history`. */
export interface InventoryEntryItemEntity {
	id: string;
	productId: string;
	productName: string;
	productBarcode: string;
	quantity: number;
	unitCost?: string;
}

export interface InventoryEntryEntity {
	id: string;
	supplierId: string;
	supplierName: string;
	warehouseId: string;
	warehouseName: string;
	entryDate: Date;
	notes: string | null;
	createdById: string;
	creatorName: string;
	createdAt: Date;
	itemCount: number;
	totalQuantity: number;
	totalCost?: string;
	items?: InventoryEntryItemEntity[];
}

/** One purchase of a product (BR-INV-04 history). */
export interface CostHistoryEntity {
	entryId: string;
	entryDate: Date;
	supplierName: string;
	warehouseName: string;
	quantity: number;
	unitCost: string;
}
