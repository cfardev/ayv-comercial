import { type ExecutionContext, ForbiddenException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { describe, expect, it, vi } from "vitest";
import { UserRole } from "../../../generated/prisma/client.js";
import { PermissionsGuard } from "../../auth/guards/permissions.guard.js";
import { UserPermissionsService } from "../../auth/permissions/user-permissions.service.js";
import type { PrismaService } from "../../common/prisma/prisma.service.js";
import { CustomersController } from "./customers.controller.js";
import { CreateCustomerDto } from "./dto/create-customer.dto.js";
import { UpdateCustomerDto } from "./dto/update-customer.dto.js";

const handlers = Object.getOwnPropertyNames(
	CustomersController.prototype,
).filter((name) => name !== "constructor") as (keyof CustomersController)[];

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

function contextFor(handler: keyof CustomersController): ExecutionContext {
	return {
		switchToHttp: () => ({
			getRequest: () => ({ headers: {}, user: { userId: "user-1" } }),
		}),
		getHandler: () => CustomersController.prototype[handler],
		getClass: () => CustomersController,
	} as unknown as ExecutionContext;
}

describe("CustomersController permissions", () => {
	it("covers every endpoint", () => {
		expect(handlers).toEqual(
			expect.arrayContaining([
				"findAll",
				"search",
				"findOne",
				"create",
				"update",
				"deactivate",
				"reactivate",
			]),
		);
	});

	it.each(handlers)("INVENTORY gets 403 on %s", async (handler) => {
		await expect(
			guardFor(UserRole.INVENTORY).canActivate(contextFor(handler)),
		).rejects.toThrow(ForbiddenException);
	});

	it.each([
		UserRole.ADMIN,
		UserRole.SELLER,
		UserRole.BILLING,
	])("%s can use every endpoint", async (role) => {
		const guard = guardFor(role);
		for (const handler of handlers) {
			await expect(guard.canActivate(contextFor(handler))).resolves.toBe(true);
		}
	});
});

async function messages(dto: object): Promise<string[]> {
	const errors = await validate(dto);
	return errors.flatMap((error) => Object.values(error.constraints ?? {}));
}

describe("customer DTO validation", () => {
	it("requires name and phone", async () => {
		const dto = plainToInstance(CreateCustomerDto, {
			type: "INDIVIDUAL",
			name: "   ",
		});

		expect(await messages(dto)).toEqual(
			expect.arrayContaining([
				"El nombre es obligatorio",
				"El teléfono es obligatorio",
			]),
		);
	});

	it("trims the fields before saving", async () => {
		const dto = plainToInstance(CreateCustomerDto, {
			type: "COMPANY",
			name: "  Distribuidora ABC ",
			ruc: " J0310000000001 ",
			phone: " 22223333 ",
		});

		expect(await messages(dto)).toEqual([]);
		expect(dto).toMatchObject({
			name: "Distribuidora ABC",
			ruc: "J0310000000001",
			phone: "22223333",
		});
	});

	it("rejects an unknown customer type", async () => {
		const dto = plainToInstance(CreateCustomerDto, {
			type: "NATURAL",
			name: "Juan",
			phone: "88887777",
		});

		expect(await messages(dto)).toEqual([
			"El tipo de cliente debe ser INDIVIDUAL o COMPANY",
		]);
	});

	it("allows clearing optional fields on update but not blanking the name", async () => {
		const dto = plainToInstance(UpdateCustomerDto, {
			idCard: null,
			address: null,
			name: " ",
		});

		expect(await messages(dto)).toEqual(["El nombre es obligatorio"]);
	});
});
