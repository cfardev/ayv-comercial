import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("xlsx", () => ({
	writeFile: vi.fn(),
	utils: {
		aoa_to_sheet: vi.fn(() => ({})),
		book_new: vi.fn(() => ({})),
		book_append_sheet: vi.fn(),
	},
}));

vi.mock("jspdf", () => ({
	default: vi.fn().mockImplementation(() => ({
		setFontSize: vi.fn(),
		text: vi.fn(),
		save: vi.fn(),
		autoPrint: vi.fn(),
		output: vi.fn(() => "blob:report"),
	})),
}));

vi.mock("jspdf-autotable", () => ({ default: vi.fn() }));

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import type {
	ProductMovementRow,
	RoiByEntryRow,
	SalesBySellerRow,
} from "../types/api.js";
import { exportReport, type GeneratedReport } from "./export-report.js";
import { REPORTS, type ReportType } from "./report-definitions.js";

const period = { from: "2026-03-01", to: "2026-03-31" };
// 16:30 UTC = 10:30 in Managua.
const generatedAt = Date.UTC(2026, 11, 4, 16, 30);

const product: ProductMovementRow = {
	productId: "p-1",
	barcode: "7501",
	productName: "Refrigeradora",
	brandName: "Mabe",
	unitsSold: 7,
	revenue: "1050.00",
};

const seller: SalesBySellerRow = {
	sellerId: "u-1",
	sellerName: "Luis",
	salesCount: 1,
	subtotal: "800.00",
	discountTotal: "100.00",
	total: "700.00",
};

const recovered: RoiByEntryRow = {
	entryId: "e-1",
	entryDate: "2026-03-05T05:00:00Z", // 23:00 on Mar 4 in Managua
	supplierName: "Distribuidora Sur",
	productNames: ["Refrigeradora", "Cocina"],
	invested: "550.00",
	recovered: "675.00",
	recoveredPercent: "122.73",
	recoveredAt: "2026-03-31T15:00:00Z",
	daysToRecover: 26,
};

const notRecovered: RoiByEntryRow = {
	...recovered,
	entryId: "e-2",
	recovered: "0.00",
	recoveredPercent: "0.00",
	recoveredAt: null,
	daysToRecover: null,
};

function generated(type: ReportType, rows: unknown[]): GeneratedReport {
	return {
		type,
		period,
		generatedAt,
		table: REPORTS[type].toTable(rows as never),
	};
}

const REPORT_CASES: [ReportType, unknown[], string][] = [
	["top-products", [product], "Productos más vendidos"],
	["bottom-products", [product], "Productos menos vendidos"],
	["sales-by-seller", [seller], "Ventas por vendedor"],
	["roi-by-entry", [recovered], "Retorno de inversión"],
];

const HEADING = [
	"Periodo: 01/03/2026 al 31/03/2026",
	"Generado el 4 dic 2026, 10:30 a. m.",
];

function sheet() {
	return vi.mocked(XLSX.utils.aoa_to_sheet).mock.calls[0][0] as unknown[][];
}

function pdf() {
	return vi.mocked(jsPDF).mock.results[0].value;
}

function pdfTable() {
	return vi.mocked(autoTable).mock.calls[0][1] as {
		head: string[][];
		body: string[][];
	};
}

afterEach(() => {
	vi.clearAllMocks();
	vi.unstubAllGlobals();
});

describe("exportReport", () => {
	it.each(
		REPORT_CASES,
	)("BR-RPT-04: %s goes to PDF headed by its name, period and generation date", (type, rows, title) => {
		exportReport("pdf", generated(type, rows));

		expect(pdf().text.mock.calls.map((call: unknown[]) => call[0])).toEqual([
			title,
			...HEADING,
		]);
		expect(pdfTable().body).toHaveLength(1);
		expect(pdf().save).toHaveBeenCalledWith(
			`reporte-${type}-2026-03-01-al-2026-03-31.pdf`,
		);
	});

	it.each(
		REPORT_CASES,
	)("BR-RPT-04: %s goes to Excel with the same heading above the table", (type, rows, title) => {
		exportReport("excel", generated(type, rows));

		const [name, line1, line2, blank, headers, ...body] = sheet();
		expect([name, line1, line2, blank]).toEqual([
			[title],
			[HEADING[0]],
			[HEADING[1]],
			[],
		]);
		expect(headers).toEqual(REPORTS[type].toTable([]).headers);
		expect(body).toHaveLength(1);
		expect(XLSX.writeFile).toHaveBeenCalledWith(
			expect.any(Object),
			`reporte-${type}-2026-03-01-al-2026-03-31.xlsx`,
		);
	});

	it.each(
		REPORT_CASES,
	)("BR-RPT-04: %s prints the PDF in a new tab", (type, rows, title) => {
		const open = vi.fn();
		vi.stubGlobal("open", open);

		exportReport("print", generated(type, rows));

		expect(pdf().text).toHaveBeenCalledWith(title, 14, 15);
		expect(pdf().autoPrint).toHaveBeenCalled();
		expect(open).toHaveBeenCalledWith("blob:report", "_blank");
		expect(pdf().save).not.toHaveBeenCalled();
	});

	it("writes money as C$ in the PDF but as a number Excel can add up", () => {
		const report = generated("sales-by-seller", [seller]);

		exportReport("pdf", report);
		expect(pdfTable().head).toEqual([
			["Vendedor", "Ventas", "Subtotal", "Descuentos", "Total (sin IVA)"],
		]);
		expect(pdfTable().body).toEqual([
			["Luis", "1", "C$800.00", "C$100.00", "C$700.00"],
		]);

		exportReport("excel", report);
		expect(sheet().at(-1)).toEqual(["Luis", 1, 800, 100, 700]);
	});

	it.each([
		"pdf",
		"excel",
		"print",
	] as const)("BR-RPT-01: «menos vendidos» goes to %s with every product, not the 20 on screen", (format) => {
		vi.stubGlobal("open", vi.fn());
		const products = Array.from({ length: 450 }, (_, i) => ({
			...product,
			productId: `p-${i}`,
			unitsSold: 0,
			revenue: "0.00",
		}));

		exportReport(format, generated("bottom-products", products));

		const body = format === "excel" ? sheet().slice(5) : pdfTable().body;
		expect(body).toHaveLength(450);
	});

	it("BR-RPT-03: an entry with no recovery date reads «No recuperado» with its %", () => {
		exportReport("pdf", generated("roi-by-entry", [recovered, notRecovered]));

		expect(pdfTable().body).toEqual([
			[
				"4 mar 2026",
				"Distribuidora Sur",
				"Refrigeradora, Cocina",
				"C$550.00",
				"C$675.00",
				"122.73 %",
				"31 mar 2026",
				"26",
			],
			[
				"4 mar 2026",
				"Distribuidora Sur",
				"Refrigeradora, Cocina",
				"C$550.00",
				"C$0.00",
				"0.00 %",
				"No recuperado",
				"-",
			],
		]);
	});
});
