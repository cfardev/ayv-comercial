import { afterEach, describe, expect, it, vi } from "vitest";
import type { InventoryMovement } from "../types/api.js";

// vi.mock is hoisted — define mocks inline
vi.mock("xlsx", () => ({
	aoa_to_sheet: vi.fn(() => ({})),
	book_new: vi.fn(() => ({})),
	book_append_sheet: vi.fn(),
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
	})),
}));

vi.mock("jspdf-autotable", () => ({
	default: vi.fn(),
}));

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import {
	exportMovementsToExcel,
	exportMovementsToPdf,
} from "./export-movements.js";

const makeMovement = (
	overrides?: Partial<InventoryMovement>,
): InventoryMovement => ({
	id: "mov-1",
	productId: "prod-1",
	productCode: "PROD-001",
	productName: "Product One",
	warehouseId: "warehouse-1",
	warehouseName: "Bodega 1",
	type: "ENTRY",
	quantity: 10,
	previousQuantity: 0,
	newQuantity: 10,
	referenceType: "INVENTORY_ENTRY",
	referenceId: "ref-1",
	userId: "user-1",
	userFullName: "Test User",
	createdAt: "2025-01-15T10:00:00Z",
	...overrides,
});

function clearAllMockCalls() {
	vi.mocked(XLSX.utils.aoa_to_sheet).mockClear();
	vi.mocked(XLSX.utils.book_new).mockClear();
	vi.mocked(XLSX.utils.book_append_sheet).mockClear();
	vi.mocked(XLSX.writeFile).mockClear();
	vi.mocked(jsPDF).mockClear();
	vi.mocked(autoTable).mockClear();
}

describe("exportMovementsToExcel", () => {
	afterEach(() => {
		clearAllMockCalls();
	});

	it("calls XLSX utils to build workbook and writeFile with correct filename", () => {
		const data = [makeMovement()];
		exportMovementsToExcel(data);

		expect(XLSX.utils.aoa_to_sheet).toHaveBeenCalled();
		expect(XLSX.utils.book_new).toHaveBeenCalled();
		expect(XLSX.utils.book_append_sheet).toHaveBeenCalled();
		expect(XLSX.writeFile).toHaveBeenCalledWith(
			expect.any(Object),
			"movimientos-inventario.xlsx",
		);
	});

	it("includes a header row plus one data row per movement", () => {
		const data = [makeMovement(), makeMovement({ id: "mov-2" })];
		exportMovementsToExcel(data);

		const aoaCall = vi.mocked(XLSX.utils.aoa_to_sheet).mock.calls[0];
		const sheetData = aoaCall[0] as string[][];

		expect(sheetData[0]).toEqual([
			"Fecha",
			"Producto",
			"Bodega",
			"Tipo",
			"Cantidad",
			"Anterior",
			"Nuevo",
			"Usuario",
			"Referencia",
		]);
		expect(sheetData).toHaveLength(3);
	});

	it("writes warehouse, previous and new quantity, and the entry or sale reference", () => {
		exportMovementsToExcel([
			makeMovement(),
			makeMovement({
				type: "EXIT",
				warehouseName: "Bodega 2",
				previousQuantity: 10,
				newQuantity: 7,
				quantity: 3,
				referenceType: "SALE",
				referenceId: "sale-1",
			}),
		]);

		const [, entry, sale] = vi.mocked(XLSX.utils.aoa_to_sheet).mock
			.calls[0][0] as string[][];
		expect(entry.slice(1)).toEqual([
			"Product One (PROD-001)",
			"Bodega 1",
			"Entrada",
			"10",
			"0",
			"10",
			"Test User",
			"Entrada ref-1",
		]);
		expect(sale.slice(2)).toEqual([
			"Bodega 2",
			"Salida",
			"3",
			"10",
			"7",
			"Test User",
			"Venta sale-1",
		]);
	});
});

describe("exportMovementsToPdf", () => {
	afterEach(() => {
		clearAllMockCalls();
	});

	it("creates a PDF with landscape orientation and calls save", () => {
		const data = [makeMovement()];
		exportMovementsToPdf(data);

		expect(jsPDF).toHaveBeenCalledWith({ orientation: "landscape" });
		const doc = vi.mocked(jsPDF).mock.results[0].value;
		expect(doc.save).toHaveBeenCalledWith("movimientos-inventario.pdf");
	});

	it("calls autoTable with headers and body rows", () => {
		const data = [makeMovement()];
		exportMovementsToPdf(data);

		expect(autoTable).toHaveBeenCalledWith(
			expect.any(Object),
			expect.objectContaining({
				head: expect.arrayContaining([
					expect.arrayContaining(["Fecha", "Tipo", "Producto"]),
				]),
				body: expect.any(Array),
			}),
		);
	});
});
