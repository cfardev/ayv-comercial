import type { InvoiceCustomer } from "../types/api.js";

/** Invoice header. Address and phone are placeholders until A&V confirms them. */
export const COMPANY_INFO = {
	name: "A&V Comercial",
	address: "Managua, Nicaragua",
	phone: "0000-0000",
};

/**
 * BR-FAC-07 customer block: a company shows its legal name and RUC; a natural
 * person shows the name and the cédula only if it has one. Both show the phone.
 */
export function customerFields(
	customer: InvoiceCustomer,
): { label: string; value: string }[] {
	const fields =
		customer.customerType === "COMPANY"
			? [
					{ label: "Razón social", value: customer.customerName },
					{ label: "RUC", value: customer.customerRuc ?? "" },
				]
			: [
					{ label: "Nombre", value: customer.customerName },
					{ label: "Cédula", value: customer.customerIdCard ?? "" },
				];
	return [
		...fields,
		{ label: "Teléfono", value: customer.customerPhone },
		{ label: "Dirección", value: customer.customerAddress ?? "" },
	].filter((field) => field.value.trim() !== "");
}

/** BR-FAC-03, as the API checks it: a company needs a non-blank RUC to be invoiced. */
export function isMissingRuc(customer: InvoiceCustomer): boolean {
	return customer.customerType === "COMPANY" && !customer.customerRuc?.trim();
}

/** BR-FAC-05: each line carries its own warranty in months. */
export function formatWarranty(months: number): string {
	if (months <= 0) return "Sin garantía";
	return months === 1 ? "1 mes" : `${months} meses`;
}

/** "0.15" → "15 %". */
export function formatTaxRate(taxRate: string): string {
	return `${Math.round(Number(taxRate) * 100)} %`;
}
