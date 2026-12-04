/** BR-SAL-03: why a line needs an administrator's authorization. */
export type AuthorizationReason = "DISCOUNT_OVER_LIMIT" | "WHOLESALE_DISCOUNT";

/** Money fields are API strings with 2 decimals. */
export interface PendingSaleItem {
	id: string;
	productName: string;
	productBarcode: string;
	warehouseName: string;
	quantity: number;
	unitPrice: string;
	unitDiscount: string;
	subtotal: string;
	authorizationReason: AuthorizationReason | null;
}

/** A sale in `GET /api/sales/pending-authorization` (D-05). */
export interface PendingSale {
	id: string;
	customerName: string;
	sellerName: string;
	subtotal: string;
	discountTotal: string;
	total: string;
	createdAt: string;
	items: PendingSaleItem[];
}

export interface PaginatedResponse<T> {
	data: T[];
	total: number;
	page: number;
	limit: number;
	totalPages: number;
}
