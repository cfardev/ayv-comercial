import {
	exportRowsToExcel,
	exportTableToPdf,
	printTable,
} from "@/lib/export/export-table.js";
import {
	displayCell,
	REPORTS,
	type ReportTable,
	type ReportType,
} from "./report-definitions.js";
import {
	formatBusinessDateTime,
	formatPeriod,
	type ReportPeriod,
} from "./report-period.js";

/** A report as it was generated: what was asked, the rows and when they were read. */
export interface GeneratedReport {
	type: ReportType;
	period: ReportPeriod;
	table: ReportTable;
	generatedAt: number;
}

export type ExportFormat = "pdf" | "excel" | "print";

/** BR-RPT-04: every report goes to PDF, Excel or print, headed by its name, period and generation date. */
export function exportReport(
	format: ExportFormat,
	{ type, period, table, generatedAt }: GeneratedReport,
): void {
	const title = REPORTS[type].label;
	const lines = [
		formatPeriod(period),
		`Generado el ${formatBusinessDateTime(generatedAt)}`,
	];
	const fileName = `reporte-${type}-${period.from}-al-${period.to}`;

	if (format === "excel") {
		exportRowsToExcel(fileName, "Reporte", [
			[title],
			...lines.map((line) => [line]),
			[],
			table.headers,
			...table.rows.map((row) => row.cells),
		]);
		return;
	}

	const pdf = {
		fileName,
		title,
		lines,
		headers: table.headers,
		rows: table.rows.map((row) =>
			row.cells.map((cell, i) => displayCell(cell, table.kinds[i])),
		),
	};
	if (format === "pdf") exportTableToPdf(pdf);
	else printTable(pdf);
}
