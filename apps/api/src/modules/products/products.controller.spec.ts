import { type ExecutionContext, ForbiddenException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { describe, expect, it } from "vitest";
import { UserRole } from "../../../generated/prisma/client.js";
import { PermissionsGuard } from "../../auth/guards/permissions.guard.js";
import { getPermissionsForRole } from "../../auth/permissions/role-permissions.map.js";
import type { UserPermissionsService } from "../../auth/permissions/user-permissions.service.js";
import { ProductsController } from "./products.controller.js";

/** Runs the real PermissionsGuard against the decorators of a ProductsController handler. */
function canCall(handler: keyof ProductsController, role: UserRole) {
	const userPermissions = {
		getPermissionNamesForUser: async () => getPermissionsForRole(role),
	} as unknown as UserPermissionsService;
	const guard = new PermissionsGuard(new Reflector(), userPermissions);
	const context = {
		switchToHttp: () => ({
			getRequest: () => ({ headers: {}, user: { userId: "user-1" } }),
		}),
		getHandler: () => ProductsController.prototype[handler],
		getClass: () => ProductsController,
	} as unknown as ExecutionContext;
	return guard.canActivate(context);
}

describe("ProductsController permissions", () => {
	it("INVENTORY cannot call PATCH /products/:id/pricing (403)", async () => {
		await expect(
			canCall("updatePricing", UserRole.INVENTORY),
		).rejects.toBeInstanceOf(ForbiddenException);
	});

	it("ADMIN can call PATCH /products/:id/pricing", async () => {
		await expect(canCall("updatePricing", UserRole.ADMIN)).resolves.toBe(true);
	});

	it("INVENTORY can create and edit products", async () => {
		await expect(canCall("create", UserRole.INVENTORY)).resolves.toBe(true);
		await expect(canCall("update", UserRole.INVENTORY)).resolves.toBe(true);
	});

	it("SELLER can list products but not create them", async () => {
		await expect(canCall("findAll", UserRole.SELLER)).resolves.toBe(true);
		await expect(canCall("create", UserRole.SELLER)).rejects.toBeInstanceOf(
			ForbiddenException,
		);
	});
});
