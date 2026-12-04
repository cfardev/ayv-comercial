export interface ProductImageEntity {
	id: string;
	url: string;
	fileKey: string | null;
	sortOrder: number;
	createdAt: Date;
}

export class ProductEntity {
	id!: string;
	barcode!: string;
	name!: string;
	features!: string | null;
	cost!: string;
	price!: string;
	status!: boolean;
	brandId!: string;
	brandName!: string;
	warrantyMonths!: number;
	lowStockThreshold!: number;
	stockCurrent!: number;
	images!: ProductImageEntity[];
	createdAt!: Date;
	updatedAt!: Date;
}
