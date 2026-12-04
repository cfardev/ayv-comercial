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
import { CreateInventoryEntryDto } from "./dto/create-inventory-entry.dto.js";
import { InventoryEntriesController } from "./inventory-entries.controller.js";

type Handler = keyof InventoryEntriesController;

/** Runs the real PermissionsGuard against the decorators of a handler. */
function canCall(handler: Handler, role: UserRole) {
	const userPermissions = {
		getPermissionNamesForUser: async () => getPermissionsForRole(role),
	} as unknown as UserPermissionsService;
	const guard = new PermissionsGuard(new Reflector(), userPermissions);
	const context = {
		switchToHttp: () => ({
			getRequest: () => ({ headers: {}, user: { userId: "user-1" } }),
		}),
		getHandler: () => InventoryEntriesController.prototype[handler],
		getClass: () => InventoryEntriesController,
	} as unknown as ExecutionContext;
	return guard.canActivate(context);
}

const ALL_HANDLERS: Handler[] = [
	"findAll",
	"findOne",
	"create",
	"findCostHistory",
];

describe("InventoryEntriesController permissions", () => {
	it("ADMIN can use every endpoint", async () => {
		for (const handler of ALL_HANDLERS) {
			await expect(canCall(handler, UserRole.ADMIN)).resolves.toBe(true);
		}
	});

	it("INVENTORY can list, read and create entries but not see the cost history", async () => {
		for (const handler of ["findAll", "findOne", "create"] as const) {
			await expect(canCall(handler, UserRole.INVENTORY)).resolves.toBe(true);
		}
		await expect(
			canCall("findCostHistory", UserRole.INVENTORY),
		).rejects.toBeInstanceOf(ForbiddenException);
	});

	it.each([
		UserRole.SELLER,
		UserRole.BILLING,
	])("%s gets 403 on every endpoint", async (role) => {
		for (const handler of ALL_HANDLERS) {
			await expect(canCall(handler, role)).rejects.toBeInstanceOf(
				ForbiddenException,
			);
		}
	});
});

// Same options as the global pipe in main.ts.
const pipe = new ValidationPipe({
	forbidNonWhitelisted: true,
	whitelist: true,
	transform: true,
});

function validate(body: unknown): Promise<CreateInventoryEntryDto> {
	return pipe.transform(body, {
		type: "body",
		metatype: CreateInventoryEntryDto,
	});
}

async function messagesFor(body: unknown): Promise<string[]> {
	try {
		await validate(body);
	} catch (error) {
		expect(error).toBeInstanceOf(BadRequestException);
		const response = (error as BadRequestException).getResponse() as {
			message: string[];
		};
		return response.message;
	}
	throw new Error("Expected the body to be rejected");
}

const validBody = {
	supplierId: "supplier-1",
	warehouseId: "warehouse-1",
	entryDate: "2026-12-03T18:00:00.000Z",
	items: [{ productId: "prod-1", quantity: 3, unitCost: 250.5 }],
};

describe("CreateInventoryEntryDto validation", () => {
	it("accepts a valid entry", async () => {
		const dto = await validate(validBody);
		expect(dto.items[0].quantity).toBe(3);
	});

	it("BR-INV-05: rejects a line with quantity 0", async () => {
		const messages = await messagesFor({
			...validBody,
			items: [{ productId: "prod-1", quantity: 0, unitCost: 10 }],
		});
		expect(messages).toContain("items.0.La cantidad debe ser al menos 1.");
	});

	it("BR-INV-05: rejects a negative unit cost", async () => {
		const messages = await messagesFor({
			...validBody,
			items: [{ productId: "prod-1", quantity: 1, unitCost: -1 }],
		});
		expect(messages).toContain(
			"items.0.El costo unitario no puede ser negativo.",
		);
	});

	it("BR-INV-05: rejects an entry without lines", async () => {
		const messages = await messagesFor({ ...validBody, items: [] });
		expect(messages).toContain("Agrega al menos un producto.");
	});

	it("rejects a supplier or warehouse left empty", async () => {
		const messages = await messagesFor({
			...validBody,
			supplierId: "",
			warehouseId: "",
		});
		expect(messages).toEqual(
			expect.arrayContaining([
				"Selecciona un proveedor.",
				"Selecciona una bodega.",
			]),
		);
	});
});
