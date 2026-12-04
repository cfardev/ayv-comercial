import "reflect-metadata";
import {
	BadRequestException,
	type ExecutionContext,
	ForbiddenException,
	ValidationPipe,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { describe, expect, it } from "vitest";
import { UserRole } from "../../../generated/prisma/client.js";
import { PermissionsGuard } from "../../auth/guards/permissions.guard.js";
import { getPermissionsForRole } from "../../auth/permissions/role-permissions.map.js";
import type { UserPermissionsService } from "../../auth/permissions/user-permissions.service.js";
import { CreateSupplierDto } from "./dto/create-supplier.dto.js";
import { UpdateSupplierDto } from "./dto/update-supplier.dto.js";
import { SuppliersController } from "./suppliers.controller.js";

const handlers = Object.getOwnPropertyNames(SuppliersController.prototype)
	.filter((name) => name !== "constructor")
	.map((name) => ({
		name,
		handler: SuppliersController.prototype[
			name as keyof SuppliersController
		] as () => unknown,
	}));

function guardFor(role: UserRole): PermissionsGuard {
	const userPermissions = {
		getPermissionNamesForUser: async () => getPermissionsForRole(role),
	} as unknown as UserPermissionsService;
	return new PermissionsGuard(new Reflector(), userPermissions);
}

function contextFor(handler: () => unknown): ExecutionContext {
	return {
		switchToHttp: () => ({
			getRequest: () => ({ headers: {}, user: { userId: "user-1" } }),
		}),
		getHandler: () => handler,
		getClass: () => SuppliersController,
	} as unknown as ExecutionContext;
}

describe("SuppliersController permissions", () => {
	it("covers every endpoint", () => {
		expect(handlers.map((h) => h.name).sort()).toEqual(
			[
				"create",
				"deactivate",
				"findAll",
				"findForPicker",
				"findOne",
				"reactivate",
				"update",
			].sort(),
		);
	});

	it.each([
		UserRole.SELLER,
		UserRole.BILLING,
	])("%s gets 403 on every endpoint", async (role) => {
		for (const { handler } of handlers) {
			await expect(
				guardFor(role).canActivate(contextFor(handler)),
			).rejects.toThrow(ForbiddenException);
		}
	});

	it.each([
		UserRole.ADMIN,
		UserRole.INVENTORY,
	])("%s can use every endpoint", async (role) => {
		for (const { handler } of handlers) {
			await expect(
				guardFor(role).canActivate(contextFor(handler)),
			).resolves.toBe(true);
		}
	});
});

// Same options as the global pipe in main.ts.
const pipe = new ValidationPipe({
	forbidNonWhitelisted: true,
	whitelist: true,
	transform: true,
});

function validate<T>(metatype: new () => T, body: unknown): Promise<T> {
	return pipe.transform(body, { type: "body", metatype });
}

describe("supplier DTO validation", () => {
	it("normalizes the RUC to 14 uppercase characters without spaces or hyphens", async () => {
		const dto = await validate(CreateSupplierDto, {
			name: "Distribuidora Andina",
			ruc: " j031-000000-0001 ",
		});
		expect(dto.ruc).toBe("J0310000000001");
	});

	it.each([
		"J03100000001",
		"J03100000000012",
		"J031000000000$",
	])("rejects RUC %s with a clear message", async (ruc) => {
		const error = await validate(CreateSupplierDto, {
			name: "Distribuidora Andina",
			ruc,
		}).catch((e: unknown) => e);
		expect(error).toBeInstanceOf(BadRequestException);
		expect((error as BadRequestException).getResponse()).toMatchObject({
			message: ["El RUC debe tener 14 caracteres alfanuméricos."],
		});
	});

	it("rejects a malformed email but accepts a missing one", async () => {
		await expect(
			validate(CreateSupplierDto, {
				name: "Distribuidora Andina",
				ruc: "J0310000000001",
				email: "no-es-correo",
			}),
		).rejects.toThrow(BadRequestException);
		await expect(
			validate(CreateSupplierDto, {
				name: "Distribuidora Andina",
				ruc: "J0310000000001",
				email: null,
			}),
		).resolves.toBeInstanceOf(CreateSupplierDto);
	});

	it("rejects fields that no longer exist (commercialConditions)", async () => {
		await expect(
			validate(CreateSupplierDto, {
				name: "Distribuidora Andina",
				ruc: "J0310000000001",
				commercialConditions: "30 días",
			}),
		).rejects.toThrow(BadRequestException);
	});

	it("lets an update omit name and RUC but not clear them", async () => {
		await expect(
			validate(UpdateSupplierDto, { phone: "8888-8888" }),
		).resolves.toBeInstanceOf(UpdateSupplierDto);
		await expect(validate(UpdateSupplierDto, { name: null })).rejects.toThrow(
			BadRequestException,
		);
		await expect(validate(UpdateSupplierDto, { ruc: null })).rejects.toThrow(
			BadRequestException,
		);
	});
});
