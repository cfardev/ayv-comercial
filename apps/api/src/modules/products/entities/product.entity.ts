export interface ProductImageEntity {
	id: string;
	url: string;
	fileKey: string | null;
	sortOrder: number;
	createdAt: Date;
}

/** Stock of the product in one warehouse; 0 when no `Stock` row exists yet (BR-INV-06). */
export interface ProductStockEntity {
	warehouseId: string;
	warehouseName: string;
	quantity: number;
}

export class ProductEntity {
	id!: string;
	barcode!: string;
	name!: string;
	features!: string | null;
	/** Absent for users without `products:view-cost` (RNF-5). */
	cost?: string;
	price!: string;
	status!: boolean;
	brandId!: string;
	brandName!: string;
	warrantyMonths!: number;
	lowStockThreshold!: number;
	/** One entry per warehouse, ordered by warehouse name. */
	stocks!: ProductStockEntity[];
	stockTotal!: number;
	images!: ProductImageEntity[];
	createdAt!: Date;
	updatedAt!: Date;
}

export interface ProductDeactivationInfo {
	productName: string;
	stockTotal: number;
	/** Sales not yet confirmed (in progress or pending authorization) that include the product. */
	pendingSalesCount: number;
}
