import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { formatMoney } from "@/modules/products/utils/format-money.js";
import { formatSaleDate } from "@/modules/sales/utils/format-sale-date.js";
import type { Invoice } from "../types/api.js";
import {
	COMPANY_INFO,
	customerFields,
	formatTaxRate,
	formatWarranty,
} from "./invoice-format.js";

const MARGIN = 14;

/** jsPDF's built-in fonts only cover Latin-1: swap the narrow no-break space some locales put in dates. */
const latin1 = (text: string) => text.replace(/\u202f/g, " ");

/** Letter-size PDF of the invoice (BR-FAC-07), the same content as the print view. */
export function downloadInvoicePdf(invoice: Invoice): void {
	const doc = new jsPDF({ format: "letter", unit: "mm" });
	const right = doc.internal.pageSize.getWidth() - MARGIN;
	const bottom = doc.internal.pageSize.getHeight() - MARGIN;

	doc.setFont("helvetica", "bold");
	doc.setFontSize(16);
	doc.text(COMPANY_INFO.name, MARGIN, 20);
	doc.text(`Factura N.º ${invoice.displayNumber}`, right, 20, {
		align: "right",
	});
	doc.setFont("helvetica", "normal");
	doc.setFontSize(10);
	doc.text(COMPANY_INFO.address, MARGIN, 26);
	doc.text(`Tel. ${COMPANY_INFO.phone}`, MARGIN, 31);
	doc.text(latin1(formatSaleDate(invoice.issuedAt)), right, 26, {
		align: "right",
	});

	let y = 42;
	doc.setFont("helvetica", "bold");
	doc.text("Cliente", MARGIN, y);
	doc.setFont("helvetica", "normal");
	y += 5;
	for (const field of customerFields(invoice)) {
		// Addresses run long; wrap them instead of running off the page.
		const lines = doc.splitTextToSize(
			`${field.label}: ${field.value}`,
			right - MARGIN,
		);
		doc.text(lines, MARGIN, y);
		y += lines.length * 5;
	}

	autoTable(doc, {
		startY: y + 2,
		margin: { left: MARGIN, right: MARGIN },
		head: [
			[
				"Código",
				"Producto",
				"Cant.",
				"Precio",
				"Descuento",
				"Subtotal",
				"Garantía",
			],
		],
		body: (invoice.items ?? []).map((item) => [
			item.productBarcode,
			item.productName,
			String(item.quantity),
			formatMoney(item.unitPrice),
			Number(item.unitDiscount) > 0 ? formatMoney(item.unitDiscount) : "-",
			formatMoney(item.subtotal),
			formatWarranty(item.warrantyMonths),
		]),
		styles: { fontSize: 9, cellPadding: 2 },
		headStyles: { fillColor: [38, 38, 38] },
		// Quantity, money and warranty columns right-aligned, headers included.
		didParseCell: ({ column, cell }) => {
			if (column.index >= 2) cell.styles.halign = "right";
		},
	});

	y =
		(doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
			.finalY + 8;
	if (y + 20 > bottom) {
		doc.addPage();
		y = 20;
	}
	doc.text(`Vendedor: ${invoice.sellerName}`, MARGIN, y);
	const totals: [string, string][] = [
		["Subtotal", invoice.subtotal],
		[`IVA ${formatTaxRate(invoice.taxRate)}`, invoice.tax],
		["Total", invoice.total],
	];
	for (const [label, amount] of totals) {
		if (label === "Total") doc.setFont("helvetica", "bold");
		doc.text(label, right - 60, y);
		doc.text(formatMoney(amount), right, y, { align: "right" });
		y += 6;
	}

	doc.save(`factura-${invoice.displayNumber}.pdf`);
}
