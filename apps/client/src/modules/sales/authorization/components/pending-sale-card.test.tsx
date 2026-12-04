import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PendingSale } from "../types/api.js";
import { PendingSaleCard } from "./pending-sale-card.js";

(
	globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const SALE: PendingSale = {
	id: "sale-1",
	customerName: "María López",
	sellerName: "Vendedor Uno",
	subtotal: "46200.50",
	discountTotal: "180.00",
	total: "46020.50",
	createdAt: "2026-12-03T18:00:00.000Z",
	items: [
		{
			id: "item-1",
			productName: "Refrigeradora 10 pies",
			productBarcode: "7501",
			warehouseName: "Bodega 2",
			quantity: 3,
			unitPrice: "15000.00",
			unitDiscount: "10.00",
			subtotal: "44970.00",
			authorizationReason: "WHOLESALE_DISCOUNT",
		},
		{
			id: "item-2",
			productName: "Licuadora",
			productBarcode: "7502",
			warehouseName: "Bodega 1",
			quantity: 1,
			unitPrice: "1200.50",
			unitDiscount: "150.00",
			subtotal: "1050.50",
			authorizationReason: "DISCOUNT_OVER_LIMIT",
		},
		{
			id: "item-3",
			productName: "Plancha",
			productBarcode: "7503",
			warehouseName: "Bodega 1",
			quantity: 1,
			unitPrice: "800.00",
			unitDiscount: "0.00",
			subtotal: "800.00",
			authorizationReason: null,
		},
	],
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

function render(props: Partial<Parameters<typeof PendingSaleCard>[0]> = {}) {
	const handlers = { onAuthorize: vi.fn(), onReject: vi.fn() };
	act(() =>
		root.render(
			<PendingSaleCard sale={SALE} busy={false} {...handlers} {...props} />,
		),
	);
	return handlers;
}

function button(label: string): HTMLButtonElement {
	const match = [...container.querySelectorAll("button")].find((b) =>
		b.textContent?.includes(label),
	);
	if (!match) throw new Error(`No button «${label}»`);
	return match;
}

describe("PendingSaleCard", () => {
	it("BR-SAL-03: shows seller, customer, totals and labels the lines that need authorization", () => {
		render();
		expect(container.textContent).toContain("María López");
		expect(container.textContent).toContain("Vendedor: Vendedor Uno");
		expect(container.textContent).toMatch(/Total\s*C\$\s?46,020\.50/);
		expect(container.textContent).toMatch(/Descuento total\s*C\$\s?180\.00/);

		const lines = container.querySelectorAll("li");
		expect(lines[0].textContent).toContain("Mayoreo con descuento");
		expect(lines[1].textContent).toContain("Descuento mayor a C$100");
		expect(lines[2].textContent).not.toMatch(/Mayoreo|mayor a C\$100/);
		expect(lines[2].className).not.toContain("amber");
	});

	it("calls back with the sale on «Autorizar» and «Rechazar»", () => {
		const { onAuthorize, onReject } = render();
		act(() => button("Autorizar").click());
		act(() => button("Rechazar").click());
		expect(onAuthorize).toHaveBeenCalledWith(SALE);
		expect(onReject).toHaveBeenCalledWith(SALE);
	});

	it("disables both actions while the approval is in flight", () => {
		render({ busy: true });
		expect(button("Autorizando").disabled).toBe(true);
		expect(button("Rechazar").disabled).toBe(true);
	});
});
