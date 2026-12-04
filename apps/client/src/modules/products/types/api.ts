export interface ProductImage {
	id: string;
	url: string;
	fileKey: string | null;
	sortOrder: number;
	createdAt: string;
}

export interface ProductStock {
	warehouseId: string;
	warehouseName: string;
	quantity: number;
}

export interface Product {
	id: string;
	barcode: string;
	name: string;
	features: string | null;
	/** Only present for users with `products:view-cost`. */
	cost?: string;
	price: string;
	status: boolean;
	brandId: string;
	brandName: string;
	warrantyMonths: number;
	lowStockThreshold: number;
	/** One entry per warehouse, ordered by warehouse name. */
	stocks: ProductStock[];
	stockTotal: number;
	images: ProductImage[];
	createdAt: string;
	updatedAt: string;
}

export interface ProductDeactivationInfo {
	productName: string;
	stockTotal: number;
	pendingSalesCount: number;
}

export interface ProductFilters {
	search?: string;
	status?: "true" | "false" | "ALL";
	brandId?: string;
	minPrice?: number;
	maxPrice?: number;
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

export interface ProductImagePayload {
	url: string;
	fileKey?: string;
	sortOrder?: number;
}

export interface CreateProductPayload {
	barcode: string;
	name: string;
	features?: string;
	cost: number;
	price: number;
	warrantyMonths: number;
	images: ProductImagePayload[];
	brandMode: "existing" | "new";
	brandId?: string;
	newBrandName?: string;
}

/** Cost and price change only through the pricing endpoint. */
export type UpdateProductPayload = Partial<
	Omit<CreateProductPayload, "cost" | "price">
>;

export interface UpdatePricingPayload {
	cost?: number;
	salePrice?: number;
	justification?: string;
	forceNegativeMargin?: boolean;
	forceLargeVariation?: boolean;
}

export interface PriceHistoryRecord {
	id: string;
	productId: string;
	previousCost: string;
	newCost: string;
	previousSalePrice: string;
	newSalePrice: string;
	justification: string | null;
	changedBy: string;
	createdAt: string;
}

export interface UpdatePricingResponse {
	product: {
		id: string;
		cost: string;
		price: string;
	};
	priceHistory: PriceHistoryRecord;
	warnings: {
		negativeMargin: boolean;
		largeVariation: boolean;
		variationPercent: number;
	};
}
