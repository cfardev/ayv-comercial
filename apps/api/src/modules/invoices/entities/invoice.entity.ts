import type { CustomerType } from "../../../../generated/prisma/client.js";

/** One invoice line, read from its `SaleItem` (BR-FAC-07). Money fields are strings with 2 decimals. */
export interface InvoiceLineEntity {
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

/** BR-FAC-05: customer data as frozen on the invoice (or as it would be frozen now). */
export interface InvoiceCustomer {
	customerType: CustomerType;
	customerName: string;
	customerIdCard: string | null;
	customerRuc: string | null;
	customerPhone: string;
	customerAddress: string | null;
}

export interface InvoiceEntity extends InvoiceAmounts, InvoiceCustomer {
	id: string;
	number: number;
	/** `number` with 6 digits (`000001`). */
	displayNumber: string;
	saleId: string;
	issuedAt: Date;
	issuedById: string;
	issuedByName: string;
	sellerName: string;
	/** Only in the detail. */
	items?: InvoiceLineEntity[];
}

/** A `CONFIRMED` sale waiting for its invoice, with the invoice it would produce. */
export interface PendingInvoiceEntity extends InvoiceAmounts, InvoiceCustomer {
	saleId: string;
	customerId: string;
	sellerName: string;
	confirmedAt: Date | null;
	items: InvoiceLineEntity[];
}
