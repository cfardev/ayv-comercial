import { type ExecutionContext, ForbiddenException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { describe, expect, it } from "vitest";
import { UserRole } from "../../../generated/prisma/client.js";
import { PermissionsGuard } from "../../auth/guards/permissions.guard.js";
import { getPermissionsForRole } from "../../auth/permissions/role-permissions.map.js";
import type { UserPermissionsService } from "../../auth/permissions/user-permissions.service.js";
import { InventoryStockController } from "./inventory-stock.controller.js";
import { WarehousesController } from "./warehouses.controller.js";

// biome-ignore lint/suspicious/noExplicitAny: any controller class
type ControllerClass = new (...args: any[]) => object;

/** Runs the real PermissionsGuard against the decorators of a controller handler. */
function canCall(controller: ControllerClass, handler: string, role: UserRole) {
	const userPermissions = {
		getPermissionNamesForUser: async () => getPermissionsForRole(role),
	} as unknown as UserPermissionsService;
	const guard = new PermissionsGuard(new Reflector(), userPermissions);
	const context = {
		switchToHttp: () => ({
			getRequest: () => ({ headers: {}, user: { userId: "user-1" } }),
		}),
		getHandler: () =>
			(controller.prototype as Record<string, unknown>)[handler],
		getClass: () => controller,
	} as unknown as ExecutionContext;
	return guard.canActivate(context);
}

const ENDPOINTS: [string, ControllerClass, string][] = [
	["GET /stock", InventoryStockController, "findAll"],
	["GET /stock/:productId", InventoryStockController, "findOne"],
	["GET /warehouses", WarehousesController, "findAll"],
];

describe("Stock endpoints permissions", () => {
	it.each(
		ENDPOINTS,
	)("BILLING gets 403 on %s", async (_, controller, handler) => {
		await expect(
			canCall(controller, handler, UserRole.BILLING),
		).rejects.toBeInstanceOf(ForbiddenException);
	});

	it.each(ENDPOINTS)("SELLER can call %s", async (_, controller, handler) => {
		await expect(canCall(controller, handler, UserRole.SELLER)).resolves.toBe(
			true,
		);
	});
});
