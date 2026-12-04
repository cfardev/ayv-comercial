import { type ExecutionContext, ForbiddenException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { describe, expect, it } from "vitest";
import { UserRole } from "../../../generated/prisma/client.js";
import { PermissionsGuard } from "../../auth/guards/permissions.guard.js";
import { getPermissionsForRole } from "../../auth/permissions/role-permissions.map.js";
import type { UserPermissionsService } from "../../auth/permissions/user-permissions.service.js";
import { AlertsController } from "./alerts.controller.js";

/** Runs the real PermissionsGuard against the decorators of an AlertsController handler. */
function canCall(handler: keyof AlertsController, role: UserRole) {
	const userPermissions = {
		getPermissionNamesForUser: async () => getPermissionsForRole(role),
	} as unknown as UserPermissionsService;
	const guard = new PermissionsGuard(new Reflector(), userPermissions);
	const context = {
		switchToHttp: () => ({
			getRequest: () => ({ headers: {}, user: { userId: "user-1" } }),
		}),
		getHandler: () => AlertsController.prototype[handler],
		getClass: () => AlertsController,
	} as unknown as ExecutionContext;
	return guard.canActivate(context);
}

const HANDLERS: (keyof AlertsController)[] = ["findLowStock", "countLowStock"];

describe("AlertsController permissions (BR-ALR-02)", () => {
	it.each(HANDLERS)("ADMIN and INVENTORY can call %s", async (handler) => {
		await expect(canCall(handler, UserRole.ADMIN)).resolves.toBe(true);
		await expect(canCall(handler, UserRole.INVENTORY)).resolves.toBe(true);
	});

	it.each(HANDLERS)("SELLER and BILLING get 403 on %s", async (handler) => {
		await expect(canCall(handler, UserRole.SELLER)).rejects.toBeInstanceOf(
			ForbiddenException,
		);
		await expect(canCall(handler, UserRole.BILLING)).rejects.toBeInstanceOf(
			ForbiddenException,
		);
	});
});
