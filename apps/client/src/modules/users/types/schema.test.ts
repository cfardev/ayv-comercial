import { describe, expect, it } from "vitest";
import {
	resetPasswordSchema,
	toUserPayload,
	type UserFormInput,
	userFormSchema,
} from "./schema.js";

const newUser: UserFormInput = {
	fullName: "Tatiana Urbina",
	username: "tatiana",
	email: "",
	password: "Inventario1",
	role: "INVENTORY",
};

function issues(schema: ReturnType<typeof userFormSchema>, values: object) {
	const result = schema.safeParse(values);
	return result.success
		? []
		: result.error.issues.map((issue) => [issue.path[0], issue.message]);
}

describe("userFormSchema", () => {
	const create = userFormSchema(false);
	const edit = userFormSchema(true);

	it("lower-cases the username and sends an empty email as null", () => {
		const values = create.parse({
			...newUser,
			fullName: " Tatiana Urbina ",
			username: " Tatiana.U_2 ",
		});

		expect(toUserPayload(values)).toEqual({
			fullName: "Tatiana Urbina",
			username: "tatiana.u_2",
			email: null,
			password: "Inventario1",
			role: "INVENTORY",
		});
	});

	it.each([
		"ab",
		"a".repeat(31),
		"tatiana urbina",
		"tatiana-u",
	])("rejects the username %j", (username) => {
		expect(issues(create, { ...newUser, username })).toEqual([
			[
				"username",
				"El usuario debe tener de 3 a 30 caracteres: minúsculas, números, punto o guion bajo",
			],
		]);
	});

	it("rejects an invalid email but accepts none", () => {
		expect(issues(create, { ...newUser, email: "tatiana@" })).toEqual([
			["email", "Correo electrónico inválido"],
		]);
		expect(issues(create, { ...newUser, email: "  " })).toEqual([]);
	});

	it("requires an initial password of at least 8 characters only when creating", () => {
		expect(issues(create, { ...newUser, password: "corta" })).toEqual([
			["password", "La contraseña debe tener al menos 8 caracteres"],
		]);
		expect(issues(edit, { ...newUser, password: "" })).toEqual([]);
	});
});

describe("resetPasswordSchema", () => {
	it("requires at least 8 characters", () => {
		expect(resetPasswordSchema.safeParse({ password: "1234567" }).success).toBe(
			false,
		);
		expect(
			resetPasswordSchema.safeParse({ password: "12345678" }).success,
		).toBe(true);
	});
});
