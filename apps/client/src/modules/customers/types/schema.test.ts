import { describe, expect, it } from "vitest";
import {
	type CustomerFormValues,
	customerFormSchema,
	toCustomerPayload,
} from "./schema.js";

const individual: CustomerFormValues = {
	type: "INDIVIDUAL",
	name: "Juan Pérez",
	idCard: "",
	ruc: "",
	phone: "88887777",
	address: "",
};

const company: CustomerFormValues = {
	...individual,
	type: "COMPANY",
	name: "Distribuidora ABC",
	ruc: "J0310000000001",
};

function issues(values: CustomerFormValues) {
	const result = customerFormSchema.safeParse(values);
	return result.success
		? []
		: result.error.issues.map((issue) => [issue.path[0], issue.message]);
}

describe("customerFormSchema", () => {
	it("rejects a company without RUC", () => {
		expect(issues({ ...company, ruc: "  " })).toEqual([
			["ruc", "El RUC es obligatorio para empresas"],
		]);
	});

	it("rejects a RUC that is not 14 alphanumeric characters", () => {
		expect(issues({ ...company, ruc: "J031-000000001" })).toEqual([
			["ruc", "El RUC debe tener 14 caracteres alfanuméricos"],
		]);
	});

	it("accepts an individual without id card", () => {
		expect(issues(individual)).toEqual([]);
	});

	it.each([
		"001-010190-0001A",
		"0010101900001a",
	])("accepts the id card %s with or without dashes", (idCard) => {
		expect(issues({ ...individual, idCard })).toEqual([]);
	});

	it("rejects a malformed id card", () => {
		expect(issues({ ...individual, idCard: "001-010190-0001" })).toEqual([
			["idCard", "La cédula debe tener el formato 000-000000-0000X"],
		]);
	});

	it("requires name and phone", () => {
		expect(issues({ ...individual, name: " ", phone: "" })).toEqual([
			["name", "El nombre es obligatorio"],
			["phone", "El teléfono es obligatorio"],
		]);
	});
});

describe("toCustomerPayload", () => {
	it("sends only the identity field of the type and nulls blanks", () => {
		expect(
			toCustomerPayload({ ...company, idCard: "001-010190-0001A" }),
		).toEqual({
			type: "COMPANY",
			name: "Distribuidora ABC",
			idCard: null,
			ruc: "J0310000000001",
			phone: "88887777",
			address: null,
		});
	});
});
