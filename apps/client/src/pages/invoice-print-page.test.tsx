import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Invoice } from "@/modules/invoices/types/api.js";
import { InvoicePrintPage } from "./invoice-print-page.js";

(
	globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const INVOICE: Invoice = {
	id: "inv-1",
	number: 1,
	displayNumber: "000001",
	saleId: "sale-1",
	issuedAt: "2026-12-03T18:00:00.000Z",
	issuedById: "u-billing",
	issuedByName: "Facturador Uno",
	sellerName: "Vendedor Uno",
	customerType: "INDIVIDUAL",
	customerName: "María López",
	customerIdCard: null,
	customerRuc: null,
	customerPhone: "8888-1234",
	customerAddress: null,
	subtotal: "100.00",
	taxRate: "0.15",
	tax: "15.00",
	total: "115.00",
	items: [],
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
	vi.restoreAllMocks();
});

describe("InvoicePrintPage", () => {
	it("BR-FAC-06: loads the invoice and only offers going back, PDF and printing (no edit or void)", async () => {
		const fetchMock = vi
			.spyOn(globalThis, "fetch")
			.mockResolvedValue(Response.json(INVOICE, { status: 200 }));
		const print = vi.spyOn(window, "print").mockImplementation(() => {});

		act(() =>
			root.render(
				<MemoryRouter initialEntries={["/facturacion/inv-1"]}>
					<QueryClientProvider client={new QueryClient()}>
						<Routes>
							<Route path="/facturacion/:id" element={<InvoicePrintPage />} />
						</Routes>
					</QueryClientProvider>
				</MemoryRouter>,
			),
		);
		// React Query notifies on a later tick: let the fetch resolve and the page re-render.
		await act(async () => {
			await new Promise((resolve) => setTimeout(resolve, 20));
		});

		expect(fetchMock.mock.calls[0][0]).toBe("/api/invoices/inv-1");
		expect(container.textContent).toContain("N.º 000001");
		const buttons = [...container.querySelectorAll("button")];
		expect(buttons.map((b) => b.textContent?.trim())).toEqual([
			"Volver a facturación",
			"Descargar PDF",
			"Imprimir",
		]);

		act(() => buttons[2].click());
		expect(print).toHaveBeenCalledTimes(1);
	});
});
