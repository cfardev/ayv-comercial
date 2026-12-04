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
import { ListInventoryMovementsDto } from "./dto/index.js";
import { InventoryMovementsController } from "./inventory-movements.controller.js";

type Handler = keyof InventoryMovementsController;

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
		getHandler: () => InventoryMovementsController.prototype[handler],
		getClass: () => InventoryMovementsController,
	} as unknown as ExecutionContext;
	return guard.canActivate(context);
}

const ALL_HANDLERS: Handler[] = ["findAll", "findMovementUsers"];

describe("InventoryMovementsController permissions", () => {
	it.each([
		UserRole.ADMIN,
		UserRole.INVENTORY,
	])("%s can list movements and the user filter options", async (role) => {
		for (const handler of ALL_HANDLERS) {
			await expect(canCall(handler, role)).resolves.toBe(true);
		}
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

	it("INVENTORY gets the user filter options without users:read", () => {
		expect(getPermissionsForRole(UserRole.INVENTORY)).not.toContain(
			"users:read",
		);
	});
});

// Same options as the global pipe in main.ts.
const pipe = new ValidationPipe({
	forbidNonWhitelisted: true,
	whitelist: true,
	transform: true,
});

function validate(query: unknown): Promise<ListInventoryMovementsDto> {
	return pipe.transform(query, {
		type: "query",
		metatype: ListInventoryMovementsDto,
	});
}

describe("ListInventoryMovementsDto", () => {
	it("accepts every kardex filter", async () => {
		await expect(
			validate({
				productId: "prod-1",
				warehouseId: "warehouse-1",
				movementType: "EXIT",
				startDate: "2026-12-01",
				endDate: "2026-12-03",
				createdBy: "user-1",
				page: "1",
				limit: "10",
			}),
		).resolves.toMatchObject({ warehouseId: "warehouse-1" });
	});

	it.each([
		["a manual adjustment type", { movementType: "ADJUSTMENT" }],
		["the removed supplier filter", { supplierId: "sup-1" }],
		["an invalid date", { endDate: "03/12/2026" }],
	])("rejects %s", async (_label, query) => {
		await expect(validate(query)).rejects.toBeInstanceOf(BadRequestException);
	});
});
