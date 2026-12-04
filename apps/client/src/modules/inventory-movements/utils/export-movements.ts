import {
	exportRowsToExcel,
	exportTableToPdf,
} from "@/lib/export/export-table.js";
import type { InventoryMovement } from "../types/api.js";
import {
	formatMovementDate,
	MOVEMENT_TYPE_LABELS,
	REFERENCE_TYPE_LABELS,
} from "./movement-labels.js";

const FILE_NAME = "movimientos-inventario";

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
	exportRowsToExcel(FILE_NAME, "Movimientos", [
		HEADERS,
		...buildMovementRows(data),
	]);
}

export function exportMovementsToPdf(data: InventoryMovement[]): void {
	exportTableToPdf({
		fileName: FILE_NAME,
		title: "Movimientos de inventario",
		lines: [
			`Total: ${data.length} movimientos — Generado el ${new Date().toLocaleString("es-AR")}`,
		],
		headers: HEADERS,
		rows: buildMovementRows(data),
	});
}
