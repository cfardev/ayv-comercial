import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import type { InventoryMovement } from "../types/api.js";
import {
	formatMovementDate,
	MOVEMENT_TYPE_LABELS,
	REFERENCE_TYPE_LABELS,
} from "./movement-labels.js";

const HEADERS = [
	"Fecha",
	"Producto",
	"Bodega",
	"Tipo",
	"Cantidad",
	"Anterior",
	"Nuevo",
	"Usuario",
	"Referencia",
];

function buildMovementRows(data: InventoryMovement[]): string[][] {
	return data.map((m) => [
		formatMovementDate(m.createdAt),
		`${m.productName} (${m.productCode})`,
		m.warehouseName,
		MOVEMENT_TYPE_LABELS[m.type],
		String(m.quantity),
		String(m.previousQuantity),
		String(m.newQuantity),
		m.userFullName,
		`${REFERENCE_TYPE_LABELS[m.referenceType]} ${m.referenceId}`,
	]);
}

export function exportMovementsToExcel(data: InventoryMovement[]): void {
	const ws = XLSX.utils.aoa_to_sheet([HEADERS, ...buildMovementRows(data)]);

	// Column widths
	ws["!cols"] = HEADERS.map(() => ({ wch: 20 }));

	const wb = XLSX.utils.book_new();
	XLSX.utils.book_append_sheet(wb, ws, "Movimientos");
	XLSX.writeFile(wb, "movimientos-inventario.xlsx");
}

export function exportMovementsToPdf(data: InventoryMovement[]): void {
	const doc = new jsPDF({ orientation: "landscape" });

	doc.setFontSize(16);
	doc.text("Movimientos de inventario", 14, 15);
	doc.setFontSize(10);
	doc.text(
		`Total: ${data.length} movimientos — Generado el ${new Date().toLocaleString("es-AR")}`,
		14,
		22,
	);

	autoTable(doc, {
		head: [HEADERS],
		body: buildMovementRows(data),
		startY: 28,
		styles: { fontSize: 7, cellPadding: 2 },
		headStyles: { fillColor: [59, 130, 246] },
		alternateRowStyles: { fillColor: [245, 245, 245] },
	});

	doc.save("movimientos-inventario.pdf");
}
