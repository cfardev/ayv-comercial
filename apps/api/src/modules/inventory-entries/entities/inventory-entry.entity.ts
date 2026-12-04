export interface InventoryEntryItemEntity {
	id: string;
	productId: string;
	productName: string;
	productBarcode: string;
	quantity: number;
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
	items?: InventoryEntryItemEntity[];
}
