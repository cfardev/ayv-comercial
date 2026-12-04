import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Invoice } from "../types/api.js";
import { InvoiceDocument } from "./invoice-document.js";

(
	globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const COMPANY_INVOICE: Invoice = {
	id: "inv-1",
	number: 1,
	displayNumber: "000001",
	saleId: "sale-1",
	issuedAt: "2026-12-03T18:00:00.000Z",
	issuedById: "u-billing",
	issuedByName: "Facturador Uno",
	sellerName: "Vendedor Uno",
	customerType: "COMPANY",
	customerName: "Hotel Las Brisas S.A.",
	customerIdCard: null,
	customerRuc: "J0310000012345",
	customerPhone: "2255-0000",
	customerAddress: null,
	subtotal: "1234.30",
	taxRate: "0.15",
	tax: "185.15",
	total: "1419.45",
	items: [
		{
			productId: "p-1",
			productName: "Refrigeradora 10 pies",
			productBarcode: "7501",
			quantity: 1,
			unitPrice: "1000.00",
			unitDiscount: "0.00",
			subtotal: "1000.00",
			warrantyMonths: 12,
		},
		{
			productId: "p-2",
			productName: "Licuadora",
			productBarcode: "7502",
			quantity: 2,
			unitPrice: "120.15",
			unitDiscount: "3.00",
			subtotal: "234.30",
			warrantyMonths: 0,
		},
	],
};

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
	container = document.createElement("div");
	document.body.append(container);
	root = createRoot(container);
});

afterEach(() => {
	act(() => root.unmount());
	container.remove();
});

function render(invoice: Invoice) {
	act(() => root.render(<InvoiceDocument invoice={invoice} />));
	return container.textContent ?? "";
}

describe("InvoiceDocument", () => {
	it("BR-FAC-07: shows header, number, date, lines with code and warranty, totals and seller", () => {
		const text = render(COMPANY_INVOICE);
		expect(text).toContain("A&V Comercial");
		expect(text).toContain("N.º 000001");
		expect(text).toMatch(/dic 2026/);

		const rows = [...container.querySelectorAll("tbody tr")].map(
			(row) => row.textContent,
		);
		expect(rows[0]).toMatch(
			/7501.*Refrigeradora 10 pies.*1.*C\$1,000\.00.*—.*12 meses/,
		);
		expect(rows[1]).toMatch(
			/7502.*Licuadora.*2.*C\$120\.15.*C\$3\.00.*C\$234\.30.*Sin garantía/,
		);

		expect(text).toMatch(/Subtotal\s*C\$1,234\.30/);
		expect(text).toMatch(/IVA 15 %\s*C\$185\.15/);
		expect(text).toMatch(/Total\s*C\$1,419\.45/);
		expect(text).toMatch(/Vendedor:\s*Vendedor Uno/);
	});

	it("BR-FAC-07: a company prints its legal name and RUC", () => {
		const text = render(COMPANY_INVOICE);
		expect(text).toMatch(/Razón social:\s*Hotel Las Brisas S\.A\./);
		expect(text).toMatch(/RUC:\s*J0310000012345/);
		expect(text).not.toContain("Cédula");
	});

	it("BR-FAC-07: a natural person prints name and cédula, and no cédula when it has none", () => {
		const person: Invoice = {
			...COMPANY_INVOICE,
			customerType: "INDIVIDUAL",
			customerName: "María López",
			customerIdCard: "001-010190-0001A",
			customerRuc: null,
		};
		let text = render(person);
		expect(text).toMatch(/Nombre:\s*María López/);
		expect(text).toMatch(/Cédula:\s*001-010190-0001A/);
		expect(text).not.toContain("RUC");

		text = render({ ...person, customerIdCard: null });
		expect(text).toMatch(/Nombre:\s*María López/);
		expect(text).not.toContain("Cédula");
	});

	it("BR-FAC-06: the invoice itself offers no action, so nothing edits or voids it", () => {
		const text = render(COMPANY_INVOICE);
		expect(container.querySelectorAll("button, a, input")).toHaveLength(0);
		expect(text).not.toMatch(/editar|anular/i);
	});
});
