import { describe, expect, it } from "vitest";
import type { InvoiceCustomer } from "../types/api.js";
import {
	customerFields,
	formatTaxRate,
	formatWarranty,
	isMissingRuc,
} from "./invoice-format.js";

const COMPANY: InvoiceCustomer = {
	customerType: "COMPANY",
	customerName: "Hotel Las Brisas S.A.",
	customerIdCard: null,
	customerRuc: "J0310000012345",
	customerPhone: "2255-0000",
	customerAddress: null,
};

const PERSON: InvoiceCustomer = {
	customerType: "INDIVIDUAL",
	customerName: "María López",
	customerIdCard: "001-010190-0001A",
	customerRuc: null,
	customerPhone: "8888-1234",
	customerAddress: "Barrio Altamira, casa 12",
};

describe("customerFields", () => {
	it("BR-FAC-07: a company shows its legal name, RUC and phone", () => {
		expect(customerFields(COMPANY)).toEqual([
			{ label: "Razón social", value: "Hotel Las Brisas S.A." },
			{ label: "RUC", value: "J0310000012345" },
			{ label: "Teléfono", value: "2255-0000" },
		]);
	});

	it("BR-FAC-07: a natural person shows name, cédula, phone and address", () => {
		expect(customerFields(PERSON)).toEqual([
			{ label: "Nombre", value: "María López" },
			{ label: "Cédula", value: "001-010190-0001A" },
			{ label: "Teléfono", value: "8888-1234" },
			{ label: "Dirección", value: "Barrio Altamira, casa 12" },
		]);
	});

	it("BR-FAC-07: the cédula only shows when the person has one", () => {
		const labels = customerFields({ ...PERSON, customerIdCard: null }).map(
			(f) => f.label,
		);
		expect(labels).toEqual(["Nombre", "Teléfono", "Dirección"]);
	});
});

describe("isMissingRuc", () => {
	it("BR-FAC-03: a company with no RUC, or a blank one, cannot be invoiced", () => {
		expect(isMissingRuc({ ...COMPANY, customerRuc: null })).toBe(true);
		expect(isMissingRuc({ ...COMPANY, customerRuc: "   " })).toBe(true);
		expect(isMissingRuc(COMPANY)).toBe(false);
	});

	it("BR-FAC-03: a natural person never needs a RUC", () => {
		expect(isMissingRuc(PERSON)).toBe(false);
	});
});

describe("formatWarranty", () => {
	it("BR-FAC-05: shows each line's warranty in months", () => {
		expect(formatWarranty(12)).toBe("12 meses");
		expect(formatWarranty(1)).toBe("1 mes");
		expect(formatWarranty(0)).toBe("Sin garantía");
	});
});

describe("formatTaxRate", () => {
	it("BR-FAC-04: shows the API rate as a percentage", () => {
		expect(formatTaxRate("0.15")).toBe("15 %");
	});
});
