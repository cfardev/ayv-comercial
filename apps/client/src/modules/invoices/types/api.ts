import type { CustomerType } from "@/modules/customers/types/api.js";

export type { PaginatedResponse } from "@/modules/customers/types/api.js";

/** One invoice line, from its `SaleItem`. Money fields are strings with 2 decimals, as the API sends them. */
export interface InvoiceLine {
	productId: string;
	productName: string;
	productBarcode: string;
	quantity: number;
	unitPrice: string;
	unitDiscount: string;
	subtotal: string;
	warrantyMonths: number;
}

/** BR-FAC-04 amounts; `taxRate` is a decimal fraction ("0.15"). */
export interface InvoiceAmounts {
	subtotal: string;
	taxRate: string;
	tax: string;
	total: string;
}

/** BR-FAC-05: customer data frozen on the invoice (or, for a pending sale, the current data). */
export interface InvoiceCustomer {
	customerType: CustomerType;
	customerName: string;
	customerIdCard: string | null;
	customerRuc: string | null;
	customerPhone: string;
	customerAddress: string | null;
}

export interface Invoice extends InvoiceAmounts, InvoiceCustomer {
	id: string;
	number: number;
	/** `number` with 6 digits (`000001`, D-10). */
	displayNumber: string;
	saleId: string;
	issuedAt: string;
	issuedById: string;
	issuedByName: string;
	sellerName: string;
	/** Only in the detail and in the `POST` response. */
	items?: InvoiceLine[];
}

/** `GET /api/invoices/pending`: a confirmed sale with the invoice it would produce. */
export interface PendingInvoice extends InvoiceAmounts, InvoiceCustomer {
	saleId: string;
	customerId: string;
	sellerName: string;
	confirmedAt: string | null;
	items: InvoiceLine[];
}

/** BR-FAC-06: search by number, customer or date (`YYYY-MM-DD`, read in Nicaragua time by the API, D-16). */
export interface InvoiceFilters {
	number?: number;
	customer?: string;
	from?: string;
	to?: string;
	page?: number;
	limit?: number;
}
