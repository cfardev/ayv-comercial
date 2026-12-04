import type { SaleStatus } from "../../../../generated/prisma/client.js";
import type { AuthorizationReason } from "../sale-rules.js";

/** Money fields are strings with 2 decimals (04-conventions). */
export interface SaleItemEntity {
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
	/** BR-SAL-03: why this line needs authorization, or null. */
	authorizationReason: AuthorizationReason | null;
}

export interface SaleEntity {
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
	authorizedAt: Date | null;
	rejectionReason: string | null;
	confirmedAt: Date | null;
	createdAt: Date;
	updatedAt: Date;
	itemCount: number;
	items?: SaleItemEntity[];
}
