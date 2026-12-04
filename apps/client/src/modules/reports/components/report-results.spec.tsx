import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GeneratedReport } from "../utils/export-report.js";
import { REPORTS } from "../utils/report-definitions.js";
import { ReportResults } from "./report-results.js";

const period = { from: "2026-03-01", to: "2026-03-31" };

let container: HTMLDivElement;
let reactRoot: ReturnType<typeof createRoot> | null = null;

beforeEach(() => {
	container = document.createElement("div");
	document.body.appendChild(container);
});

afterEach(() => {
	reactRoot?.unmount();
	reactRoot = null;
	document.body.removeChild(container);
});

function render(report: GeneratedReport) {
	reactRoot = createRoot(container);
	flushSync(() => {
		reactRoot?.render(<ReportResults report={report} />);
	});
}

describe("ReportResults", () => {
	it("BR-RPT-04: an empty period reads «Sin datos en el periodo seleccionado»", () => {
		render({
			type: "sales-by-seller",
			period,
			generatedAt: 0,
			table: REPORTS["sales-by-seller"].toTable([]),
		});

		expect(container.textContent).toContain("Ventas por vendedor");
		expect(container.textContent).toContain(
			"Periodo: 01/03/2026 al 31/03/2026",
		);
		expect(container.textContent).toContain(
			"Sin datos en el periodo seleccionado",
		);
		expect(container.querySelector("table")).toBeNull();
	});

	it("shows the best sellers as a table and a bar per product", () => {
		render({
			type: "top-products",
			period,
			generatedAt: 0,
			table: REPORTS["top-products"].toTable([
				{
					productId: "p-1",
					barcode: "7501",
					productName: "Refrigeradora",
					brandName: "Mabe",
					unitsSold: 8,
					revenue: "1050.00",
				},
				{
					productId: "p-2",
					barcode: "7502",
					productName: "Cocina",
					brandName: "Mabe",
					unitsSold: 2,
					revenue: "700.00",
				},
			]),
		});

		const rows = Array.from(container.querySelectorAll("tbody tr")).map((row) =>
			Array.from(row.querySelectorAll("td")).map((td) => td.textContent),
		);
		expect(rows).toEqual([
			["7501", "Refrigeradora", "Mabe", "8", "C$1,050.00"],
			["7502", "Cocina", "Mabe", "2", "C$700.00"],
		]);

		const bars = Array.from(
			container.querySelectorAll<HTMLElement>("figure li [aria-hidden] span"),
		).map((bar) => bar.style.width);
		expect(bars).toEqual(["100%", "25%"]);
	});

	it("draws no chart for sales by seller", () => {
		render({
			type: "sales-by-seller",
			period,
			generatedAt: 0,
			table: REPORTS["sales-by-seller"].toTable([
				{
					sellerId: "u-1",
					sellerName: "Luis",
					salesCount: 1,
					subtotal: "800.00",
					discountTotal: "100.00",
					total: "700.00",
				},
			]),
		});

		expect(container.querySelector("figure")).toBeNull();
		expect(container.querySelector("tbody")?.textContent).toContain("Luis");
	});
});
