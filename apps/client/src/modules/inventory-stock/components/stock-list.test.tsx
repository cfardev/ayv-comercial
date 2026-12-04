import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { StockItem } from "../types/api.js";
import { StockList } from "./stock-list.js";

(
	globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const NO_ENTRIES: StockItem = {
	id: "prod-1",
	barcode: "7501234567890",
	name: "Refrigeradora 10 pies",
	brandName: "Mabe",
	price: "13200.00",
	warrantyMonths: 12,
	stocks: [
		{
			warehouseId: "warehouse-1",
			warehouseName: "Bodega 1",
			quantity: 0,
			status: "OUT",
		},
		{
			warehouseId: "warehouse-2",
			warehouseName: "Bodega 2",
			quantity: 0,
			status: "OUT",
		},
	],
	stockTotal: 0,
};

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
	container = document.createElement("div");
	document.body.append(container);
	root = createRoot(container);
});

afterEach(() => {
	act(() => root.unmount());
	container.remove();
});

function render(items: StockItem[]) {
	act(() => root.render(<StockList items={items} isLoading={false} />));
}

describe("StockList", () => {
	it("shows «Sin resultados» when nothing matches", () => {
		render([]);
		expect(container.textContent).toContain("Sin resultados");
	});

	it("a product without entries shows 0 and «Sin existencias» in both warehouses", () => {
		render([NO_ENTRIES]);
		const card = container.querySelector("li");
		expect(card?.textContent).toContain("Bodega 1: 0 · Sin existencias");
		expect(card?.textContent).toContain("Bodega 2: 0 · Sin existencias");
		expect(card?.textContent).toContain("C$");
	});
});
