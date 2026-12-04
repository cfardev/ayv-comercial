import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

/** A table with its heading, as it goes to a PDF or to print. */
export interface PdfTable {
	/** File name without extension. */
	fileName: string;
	title: string;
	/** Lines under the title: period, totals, generation date. */
	lines: string[];
	headers: string[];
	rows: string[][];
}

function buildPdf({ title, lines, headers, rows }: PdfTable): jsPDF {
	const doc = new jsPDF({ orientation: "landscape" });

	doc.setFontSize(16);
	doc.text(title, 14, 15);
	doc.setFontSize(10);
	lines.forEach((line, i) => {
		doc.text(line, 14, 22 + i * 6);
	});

	autoTable(doc, {
		head: [headers],
		body: rows,
		startY: 22 + lines.length * 6,
		styles: { fontSize: 7, cellPadding: 2 },
		headStyles: { fillColor: [59, 130, 246] },
		alternateRowStyles: { fillColor: [245, 245, 245] },
	});

	return doc;
}

export function exportTableToPdf(table: PdfTable): void {
	buildPdf(table).save(`${table.fileName}.pdf`);
}

/** Opens the same PDF in a new tab with the print dialog. */
export function printTable(table: PdfTable): void {
	const doc = buildPdf(table);
	doc.autoPrint();
	window.open(doc.output("bloburl"), "_blank");
}

/** `rows` is the whole sheet, heading rows included. Numbers stay numbers so Excel can add them up. */
export function exportRowsToExcel(
	fileName: string,
	sheetName: string,
	rows: (string | number)[][],
): void {
	const ws = XLSX.utils.aoa_to_sheet(rows);
	const columns = rows.reduce((n, row) => Math.max(n, row.length), 0);
	ws["!cols"] = Array.from({ length: columns }, () => ({ wch: 20 }));

	const wb = XLSX.utils.book_new();
	XLSX.utils.book_append_sheet(wb, ws, sheetName);
	XLSX.writeFile(wb, `${fileName}.xlsx`);
}
