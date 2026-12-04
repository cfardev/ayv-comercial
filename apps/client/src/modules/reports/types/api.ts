/** Mirrors `apps/api/src/modules/reports/entities/report.entity.ts`. Money is a string with 2 decimals, without VAT; dates are ISO instants. */
export interface ReportResult<T> {
	data: T[];
}

/** BR-RPT-01. */
export interface ProductMovementRow {
	productId: string;
	barcode: string;
	productName: string;
	brandName: string;
	unitsSold: number;
	revenue: string;
}

/** BR-RPT-02. */
export interface SalesBySellerRow {
	sellerId: string;
	sellerName: string;
	salesCount: number;
	subtotal: string;
	discountTotal: string;
	total: string;
}

/** BR-RPT-03. `recoveredAt` and `daysToRecover` are `null` when the entry is not recovered. */
export interface RoiByEntryRow {
	entryId: string;
	entryDate: string;
	supplierName: string;
	productNames: string[];
	invested: string;
	recovered: string;
	recoveredPercent: string;
	recoveredAt: string | null;
	daysToRecover: number | null;
}
