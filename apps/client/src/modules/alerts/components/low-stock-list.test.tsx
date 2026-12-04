import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LowStockAlert } from "../types/api.js";
import { LowStockList } from "./low-stock-list.js";

(
	globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const OUT: LowStockAlert = {
	productId: "prod-1",
	barcode: "7501234567890",
	productName: "Refrigeradora 10 pies",
	brandName: "Mabe",
	warehouseId: "warehouse-2",
	warehouseName: "Bodega 2",
	quantity: 0,
	lowStockThreshold: 3,
	status: "OUT",
};

const LOW: LowStockAlert = {
	...OUT,
	warehouseId: "warehouse-1",
	warehouseName: "Bodega 1",
	quantity: 2,
	status: "LOW",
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

describe("LowStockList", () => {
	it("says so when no product is in alert", () => {
		act(() => root.render(<LowStockList alerts={[]} isLoading={false} />));
		expect(container.textContent).toContain("No hay productos con stock bajo.");
	});

	it("badges each warehouse «Sin existencias» or «Stock bajo», without the threshold action for INVENTORY", () => {
		act(() =>
			root.render(<LowStockList alerts={[OUT, LOW]} isLoading={false} />),
		);
		const cards = container.querySelectorAll("li");
		expect(cards[0].textContent).toContain("Bodega 2: 0 · Sin existencias");
		expect(cards[1].textContent).toContain("Bodega 1: 2 · Stock bajo");
		expect(cards[1].textContent).toContain("Umbral: 3");
		expect(container.textContent).not.toContain("Definir umbral");
	});

	it("«Definir umbral» hands the alert to ADMIN's dialog", () => {
		const onSetThreshold = vi.fn();
		act(() =>
			root.render(
				<LowStockList
					alerts={[LOW]}
					isLoading={false}
					onSetThreshold={onSetThreshold}
				/>,
			),
		);
		const button = container.querySelector("li button") as HTMLButtonElement;
		act(() => button.click());
		expect(onSetThreshold).toHaveBeenCalledWith(LOW);
	});
});
