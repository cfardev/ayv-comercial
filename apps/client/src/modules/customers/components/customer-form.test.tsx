import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Customer } from "../types/api.js";
import { CustomerForm } from "./customer-form.js";

(
	globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const COMPANY: Customer = {
	id: "cust-1",
	type: "COMPANY",
	name: "Empresa QA S.A.",
	idCard: null,
	ruc: "J0310000000001",
	phone: "2222-0001",
	address: null,
	isActive: true,
	createdAt: "2026-12-01T00:00:00.000Z",
	updatedAt: "2026-12-01T00:00:00.000Z",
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

describe("CustomerForm", () => {
	it("editing a company keeps the company type and shows the RUC field", async () => {
		await act(async () => {
			root.render(
				<CustomerForm
					active
					customer={COMPANY}
					onSubmit={vi.fn()}
					onCancel={vi.fn()}
					idPrefix="customer-edit"
				/>,
			);
		});

		const labels = [...container.querySelectorAll("label")].map(
			(label) => label.textContent ?? "",
		);
		expect(container.querySelector("#customer-edit-type")?.textContent).toBe(
			"Empresa",
		);
		expect(labels.some((text) => text.includes("RUC"))).toBe(true);
		expect(labels.some((text) => text.includes("Cédula"))).toBe(false);
		expect(
			(container.querySelector("#customer-edit-ruc") as HTMLInputElement)
				?.value,
		).toBe("J0310000000001");
	});
});
