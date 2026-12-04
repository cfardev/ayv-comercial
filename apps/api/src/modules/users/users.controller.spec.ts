import { type ExecutionContext, ForbiddenException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { describe, expect, it, vi } from "vitest";
import { UserRole } from "../../../generated/prisma/client.js";
import { PermissionsGuard } from "../../auth/guards/permissions.guard.js";
import { UserPermissionsService } from "../../auth/permissions/user-permissions.service.js";
import type { PrismaService } from "../../common/prisma/prisma.service.js";
import { CreateUserDto } from "./dto/create-user.dto.js";
import { ResetPasswordDto } from "./dto/reset-password.dto.js";
import { UpdateUserDto } from "./dto/update-user.dto.js";
import { UsersController } from "./users.controller.js";

const handlers = Object.getOwnPropertyNames(UsersController.prototype).filter(
	(name) => name !== "constructor",
) as (keyof UsersController)[];

function guardFor(role: UserRole) {
	const prisma = {
		user: {
			findUnique: vi.fn().mockResolvedValue({ role, status: "ACTIVE" }),
		},
	} as unknown as PrismaService;
	return new PermissionsGuard(
		new Reflector(),
		new UserPermissionsService(prisma),
	);
}

function contextFor(handler: keyof UsersController): ExecutionContext {
	return {
		switchToHttp: () => ({
			getRequest: () => ({ headers: {}, user: { userId: "user-1" } }),
		}),
		getHandler: () => UsersController.prototype[handler],
		getClass: () => UsersController,
	} as unknown as ExecutionContext;
}

describe("UsersController permissions", () => {
	it("exposes exactly the user endpoints, with no hard delete", () => {
		expect([...handlers].sort()).toEqual(
			[
				"findAll",
				"findOne",
				"create",
				"update",
				"deactivate",
				"reactivate",
				"resetPassword",
			].sort(),
		);
	});

	it.each([
		UserRole.SELLER,
		UserRole.INVENTORY,
		UserRole.BILLING,
	])("%s gets 403 on every endpoint", async (role) => {
		const guard = guardFor(role);
		for (const handler of handlers) {
			await expect(guard.canActivate(contextFor(handler))).rejects.toThrow(
				ForbiddenException,
			);
		}
	});

	it("ADMIN can use every endpoint", async () => {
		const guard = guardFor(UserRole.ADMIN);
		for (const handler of handlers) {
			await expect(guard.canActivate(contextFor(handler))).resolves.toBe(true);
		}
	});
});

async function messages(dto: object): Promise<string[]> {
	const errors = await validate(dto, { whitelist: true });
	return errors.flatMap((error) => Object.values(error.constraints ?? {}));
}

const validUser = {
	fullName: "Tatiana Urbina",
	username: "tatiana",
	password: "Inventario1",
	role: "INVENTORY",
};

describe("user DTO validation", () => {
	it("trims, lower-cases the username and turns an empty email into null", async () => {
		const dto = plainToInstance(CreateUserDto, {
			...validUser,
			fullName: "  Tatiana Urbina ",
			username: " Tatiana.U_2 ",
			email: "  ",
		});

		expect(await messages(dto)).toEqual([]);
		expect(dto).toMatchObject({
			fullName: "Tatiana Urbina",
			username: "tatiana.u_2",
			email: null,
		});
	});

	it.each([
		"ab",
		"a".repeat(31),
		"tatiana urbina",
		"tatiana-u",
		"tatiana@ayv",
	])("rejects the username %j", async (username) => {
		const dto = plainToInstance(CreateUserDto, { ...validUser, username });

		expect(await messages(dto)).toEqual([
			"El usuario debe tener de 3 a 30 caracteres: minúsculas, números, punto o guion bajo",
		]);
	});

	it("requires a name, a valid email when present, 8+ character password and a known role", async () => {
		const dto = plainToInstance(CreateUserDto, {
			fullName: " ",
			username: "tatiana",
			email: "no-es-correo",
			password: "corta",
			role: "MANAGER",
		});

		expect(await messages(dto)).toEqual(
			expect.arrayContaining([
				"El nombre es obligatorio",
				"Correo electrónico inválido",
				"La contraseña debe tener al menos 8 caracteres",
				"El rol debe ser ADMIN, SELLER, INVENTORY o BILLING",
			]),
		);
	});

	it("does not accept a password on update", async () => {
		const errors = await validate(
			plainToInstance(UpdateUserDto, { password: "OtraClave1" }),
			{ whitelist: true, forbidNonWhitelisted: true },
		);

		expect(errors.map((error) => error.property)).toEqual(["password"]);
	});

	it("allows clearing the email on update", async () => {
		const dto = plainToInstance(UpdateUserDto, { email: "" });

		expect(await messages(dto)).toEqual([]);
		expect(dto.email).toBeNull();
	});

	it("requires at least 8 characters to reset a password", async () => {
		expect(
			await messages(
				plainToInstance(ResetPasswordDto, { password: "1234567" }),
			),
		).toEqual(["La contraseña debe tener al menos 8 caracteres"]);
		expect(
			await messages(
				plainToInstance(ResetPasswordDto, { password: "12345678" }),
			),
		).toEqual([]);
	});
});
