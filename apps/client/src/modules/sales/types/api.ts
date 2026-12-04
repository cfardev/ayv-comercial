export type SaleStatus =
	| "IN_PROGRESS"
	| "PENDING_AUTHORIZATION"
	| "CONFIRMED"
	| "INVOICED";

export const SALE_STATUS_LABELS: Record<SaleStatus, string> = {
	IN_PROGRESS: "Por corregir",
	PENDING_AUTHORIZATION: "Pendiente de autorización",
	CONFIRMED: "Confirmada",
	INVOICED: "Facturada",
};

/** BR-SAL-03: why a line needs an administrator's authorization. */
export type AuthorizationReason = "DISCOUNT_OVER_LIMIT" | "WHOLESALE_DISCOUNT";

export const AUTHORIZATION_REASON_LABELS: Record<AuthorizationReason, string> =
	{
		DISCOUNT_OVER_LIMIT: "descuento mayor a C$100 por unidad",
		WHOLESALE_DISCOUNT: "descuento en mayoreo (3 o más unidades)",
	};

/** Money fields are strings with 2 decimals, as the API sends them. */
export interface SaleItem {
	id: string;
	productId: string;
	productName: string;
	productBarcode: string;
	warehouseId: string;
	warehouseName: string;
	quantity: number;
	unitPrice: string;
	unitDiscount: string;
	subtotal: string;
	warrantyMonths: number;
	authorizationReason: AuthorizationReason | null;
}

export interface Sale {
	id: string;
	status: SaleStatus;
	customerId: string;
	customerName: string;
	sellerId: string;
	sellerName: string;
	subtotal: string;
	discountTotal: string;
	total: string;
	shippingAddress: string | null;
	authorizedById: string | null;
	authorizedByName: string | null;
	authorizedAt: string | null;
	rejectionReason: string | null;
	confirmedAt: string | null;
	createdAt: string;
	updatedAt: string;
	itemCount: number;
	/** Only in the detail and in the POST / PUT responses. */
	items?: SaleItem[];
}

export interface SaleFilters {
	customerId?: string;
	sellerId?: string;
	status?: SaleStatus;
	/** `YYYY-MM-DD`, read in Nicaragua time by the API (D-16). */
	from?: string;
	to?: string;
	page?: number;
	limit?: number;
}

/** Body of `POST /api/sales` and `PUT /api/sales/:id`. */
export interface SalePayload {
	customerId: string;
	shippingAddress?: string;
	items: {
		productId: string;
		warehouseId: string;
		quantity: number;
		unitDiscount: number;
	}[];
}

export interface PaginatedResponse<T> {
	data: T[];
	total: number;
	page: number;
	limit: number;
	totalPages: number;
}
