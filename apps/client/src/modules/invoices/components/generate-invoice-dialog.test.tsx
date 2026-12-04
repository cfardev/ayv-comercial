import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ClienteEditPage } from "@/pages/cliente-edit-page.js";
import type { PendingInvoice } from "../types/api.js";
import { GenerateInvoiceDialog } from "./generate-invoice-dialog.js";

(
	globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const SALE: PendingInvoice = {
	saleId: "sale-1",
	customerId: "c-1",
	sellerName: "Vendedor Uno",
	confirmedAt: "2026-12-03T18:00:00.000Z",
	customerType: "COMPANY",
	customerName: "Hotel Las Brisas S.A.",
	customerIdCard: null,
	customerRuc: "J0310000012345",
	customerPhone: "2255-0000",
	customerAddress: null,
	subtotal: "1000.00",
	taxRate: "0.15",
	tax: "150.00",
	total: "1150.00",
	items: [
		{
			productId: "p-1",
			productName: "Refrigeradora 10 pies",
			productBarcode: "7501",
			quantity: 1,
			unitPrice: "1000.00",
			unitDiscount: "0.00",
			subtotal: "1000.00",
			warrantyMonths: 12,
		},
	],
};

let currentPath = "";
function LocationProbe() {
	currentPath = useLocation().pathname;
	return null;
}

let container: HTMLDivElement;
let root: Root;
let queryClient: QueryClient;

beforeEach(() => {
	container = document.createElement("div");
	document.body.append(container);
	root = createRoot(container);
	queryClient = new QueryClient();
});

afterEach(() => {
	act(() => root.unmount());
	container.remove();
	vi.restoreAllMocks();
});

function render(sale: PendingInvoice) {
	act(() =>
		root.render(
			<MemoryRouter initialEntries={["/facturacion"]}>
				<QueryClientProvider client={queryClient}>
					<Routes>
						<Route
							path="/facturacion"
							element={<GenerateInvoiceDialog sale={sale} onClose={() => {}} />}
						/>
						<Route path="/clientes/:id/editar" element={<ClienteEditPage />} />
					</Routes>
					<LocationProbe />
				</QueryClientProvider>
			</MemoryRouter>,
		),
	);
}

/** Dialogs render in a portal, so look in the whole document. */
function button(label: string): HTMLButtonElement {
	const match = [...document.body.querySelectorAll("button")].find(
		(b) => b.textContent?.trim() === label,
	);
	if (!match) throw new Error(`No button «${label}»`);
	return match;
}

async function click(label: string) {
	await act(async () => {
		button(label).click();
		await new Promise((resolve) => setTimeout(resolve, 20));
	});
}

describe("GenerateInvoiceDialog", () => {
	it("BR-FAC-03: a company without RUC is flagged and cannot be issued; «Editar cliente» opens its form", async () => {
		render({ ...SALE, customerRuc: "  " });
		const text = document.body.textContent ?? "";
		expect(text).toContain("Datos del cliente incompletos: falta el RUC");
		expect(button("Emitir factura").disabled).toBe(true);

		const link = document.body.querySelector<HTMLAnchorElement>(
			'a[href="/clientes/c-1/editar"]',
		);
		await act(async () => link?.click());
		expect(currentPath).toBe("/clientes/c-1/editar");
		expect(container.textContent).toContain(
			"Modifica los datos de Hotel Las Brisas S.A.",
		);
	});

	it("shows the sale, the customer and the invoice it would produce", () => {
		render(SALE);
		const text = document.body.textContent ?? "";
		expect(text).toMatch(/Razón social:\s*Hotel Las Brisas S\.A\./);
		expect(text).toContain("Refrigeradora 10 pies");
		expect(text).toContain("Garantía: 12 meses");
		expect(text).toMatch(/IVA 15 %\s*C\$150\.00/);
		expect(text).toMatch(/Total\s*C\$1,150\.00/);
		expect(text).not.toContain("falta el RUC");
		expect(button("Emitir factura").disabled).toBe(false);
	});

	it("BR-FAC-06: warns that it cannot be voided, issues, refreshes invoices and sales, and opens the print view", async () => {
		const fetchMock = vi
			.spyOn(globalThis, "fetch")
			.mockResolvedValue(
				Response.json(
					{ id: "inv-1", displayNumber: "000001" },
					{ status: 201 },
				),
			);
		const invalidate = vi.spyOn(queryClient, "invalidateQueries");
		render(SALE);

		await click("Emitir factura");
		expect(document.body.textContent).toContain(
			"La factura no podrá anularse ni editarse.",
		);
		expect(fetchMock).not.toHaveBeenCalled();

		await click("Emitir");
		const [url, init] = fetchMock.mock.calls[0];
		expect(url).toBe("/api/invoices");
		expect(init?.method).toBe("POST");
		expect(JSON.parse(String(init?.body))).toEqual({ saleId: "sale-1" });
		expect(invalidate).toHaveBeenCalledWith({ queryKey: ["invoices"] });
		expect(invalidate).toHaveBeenCalledWith({ queryKey: ["sales"] });
		expect(currentPath).toBe("/facturacion/inv-1");
	});

	it("shows the API message when the sale was already invoiced (409)", async () => {
		vi.spyOn(globalThis, "fetch").mockResolvedValue(
			Response.json(
				{
					message: "La venta no existe, no está confirmada o ya fue facturada.",
				},
				{ status: 409 },
			),
		);
		render(SALE);
		await click("Emitir factura");
		await click("Emitir");
		expect(document.body.textContent).toContain(
			"La venta no existe, no está confirmada o ya fue facturada.",
		);
		expect(currentPath).toBe("/facturacion");
	});
});
