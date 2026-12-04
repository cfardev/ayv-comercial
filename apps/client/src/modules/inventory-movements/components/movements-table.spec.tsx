import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { InventoryMovement } from "../types/api.js";
import { MovementsTable } from "./movements-table.js";

const entryMovement: InventoryMovement = {
	id: "mov-1",
	productId: "prod-1",
	productCode: "7501000000011",
	productName: "Licuadora",
	warehouseId: "warehouse-1",
	warehouseName: "Bodega 1",
	type: "ENTRY",
	quantity: 3,
	previousQuantity: 5,
	newQuantity: 8,
	referenceType: "INVENTORY_ENTRY",
	referenceId: "cmentry0000000001",
	userId: "user-inv",
	userFullName: "Encargado Inventario",
	createdAt: "2026-12-03T16:00:00Z",
};

const saleMovement: InventoryMovement = {
	...entryMovement,
	id: "mov-2",
	warehouseId: "warehouse-2",
	warehouseName: "Bodega 2",
	type: "EXIT",
	quantity: 2,
	previousQuantity: 4,
	newQuantity: 2,
	referenceType: "SALE",
	referenceId: "cmsale00000000001",
	userFullName: "Vendedor",
};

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

function renderTable(
	props: Partial<React.ComponentProps<typeof MovementsTable>>,
) {
	reactRoot = createRoot(container);
	flushSync(() => {
		reactRoot?.render(
			<MemoryRouter>
				<MovementsTable
					items={[]}
					isLoading={false}
					canOpenReference={() => true}
					{...props}
				/>
			</MemoryRouter>,
		);
	});
}

/** The desktop table; the mobile cards repeat the same data. */
function tableRows() {
	return Array.from(container.querySelectorAll("tbody tr"));
}

describe("MovementsTable", () => {
	it("shows the empty state", () => {
		renderTable({});
		expect(container.textContent).toContain(
			"No se encontraron movimientos con los filtros seleccionados",
		);
	});

	it("shows an entry and a sale with warehouse, type, previous → new and user", () => {
		renderTable({ items: [entryMovement, saleMovement] });

		const [entryRow, saleRow] = tableRows().map((row) => row.textContent);
		expect(entryRow).toContain("Licuadora");
		expect(entryRow).toContain("Bodega 1");
		expect(entryRow).toContain("Entrada");
		expect(entryRow).toContain("5 → 8");
		expect(entryRow).toContain("Encargado Inventario");
		expect(saleRow).toContain("Bodega 2");
		expect(saleRow).toContain("Salida");
		expect(saleRow).toContain("4 → 2");
		expect(saleRow).toContain("Vendedor");
	});

	it("links each reference to its entry or sale", () => {
		renderTable({ items: [entryMovement, saleMovement] });

		const [entryLink, saleLink] = tableRows().map((row) =>
			row.querySelector("a"),
		);
		expect(entryLink?.getAttribute("href")).toBe(
			"/inventario/entradas/cmentry0000000001",
		);
		expect(entryLink?.textContent).toBe("Entrada #00000001");
		expect(saleLink?.getAttribute("href")).toBe("/ventas/cmsale00000000001");
		expect(saleLink?.textContent).toBe("Venta #00000001");
	});

	it("shows the reference as text when the user cannot open it", () => {
		renderTable({
			items: [entryMovement, saleMovement],
			canOpenReference: (type) => type === "INVENTORY_ENTRY",
		});

		const [entryRow, saleRow] = tableRows();
		expect(entryRow.querySelector("a")).not.toBeNull();
		expect(saleRow.querySelector("a")).toBeNull();
		expect(saleRow.textContent).toContain("Venta #00000001");
	});

	it("calls onSort with the column of the clicked header", () => {
		const onSort = vi.fn();
		renderTable({ items: [entryMovement], onSort });

		const productHeader = Array.from(
			container.querySelectorAll("th button"),
		).find((b) => b.textContent?.includes("Producto")) as HTMLButtonElement;
		productHeader.click();

		expect(onSort).toHaveBeenCalledWith("productName");
	});
});
