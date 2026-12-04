import { afterEach, describe, expect, it, vi } from "vitest";
import type { Invoice } from "../types/api.js";

const doc = {
	internal: { pageSize: { getWidth: () => 215.9, getHeight: () => 279.4 } },
	setFont: vi.fn(),
	setFontSize: vi.fn(),
	text: vi.fn(),
	splitTextToSize: vi.fn((text: string) => [text]),
	addPage: vi.fn(),
	save: vi.fn(),
	lastAutoTable: { finalY: 120 },
};

vi.mock("jspdf", () => ({ default: vi.fn(() => doc) }));
vi.mock("jspdf-autotable", () => ({ default: vi.fn() }));

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { downloadInvoicePdf } from "./invoice-pdf.js";

const INVOICE: Invoice = {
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
	],
};

/** Every string drawn with `doc.text`, in order. */
const drawnText = () => doc.text.mock.calls.map(([text]) => String(text));

afterEach(() => vi.clearAllMocks());

describe("downloadInvoicePdf", () => {
	it("BR-FAC-07: draws a letter-size invoice with header, customer, lines with warranty, totals and seller", () => {
		downloadInvoicePdf(INVOICE);

		expect(jsPDF).toHaveBeenCalledWith({ format: "letter", unit: "mm" });
		const text = drawnText();
		expect(text).toEqual(
			expect.arrayContaining([
				"A&V Comercial",
				"Factura N.º 000001",
				"Razón social: Hotel Las Brisas S.A.",
				"RUC: J0310000012345",
				"Teléfono: 2255-0000",
				"Vendedor: Vendedor Uno",
				"IVA 15 %",
				"C$185.15",
				"Total",
				"C$1,419.45",
			]),
		);

		const table = vi.mocked(autoTable).mock.calls[0][1];
		expect(table.head).toEqual([
			[
				"Código",
				"Producto",
				"Cant.",
				"Precio",
				"Descuento",
				"Subtotal",
				"Garantía",
			],
		]);
		expect(table.body).toEqual([
			[
				"7501",
				"Refrigeradora 10 pies",
				"1",
				"C$1,000.00",
				"-",
				"C$1,000.00",
				"12 meses",
			],
		]);
		expect(doc.save).toHaveBeenCalledWith("factura-000001.pdf");
	});

	it("BR-FAC-07: a natural person's PDF shows the cédula instead of a RUC", () => {
		downloadInvoicePdf({
			...INVOICE,
			customerType: "INDIVIDUAL",
			customerName: "María López",
			customerIdCard: "001-010190-0001A",
			customerRuc: null,
		});
		const text = drawnText();
		expect(text).toContain("Nombre: María López");
		expect(text).toContain("Cédula: 001-010190-0001A");
		expect(text.some((t) => t.startsWith("RUC"))).toBe(false);
	});

	it("moves the totals to a new page when the table ends at the bottom", () => {
		doc.lastAutoTable.finalY = 270;
		downloadInvoicePdf(INVOICE);
		doc.lastAutoTable.finalY = 120;
		expect(doc.addPage).toHaveBeenCalledTimes(1);
	});
});
