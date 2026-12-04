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
import {
	ProductMovementQueryDto,
	ReportPeriodDto,
	RoiByEntryQueryDto,
} from "./dto/report-query.dto.js";
import { ReportsController } from "./reports.controller.js";

type Handler = keyof ReportsController;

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
		getHandler: () => ReportsController.prototype[handler],
		getClass: () => ReportsController,
	} as unknown as ExecutionContext;
	return guard.canActivate(context);
}

const HANDLERS: Handler[] = ["productMovement", "salesBySeller", "roiByEntry"];

describe("ReportsController permissions (RF-11)", () => {
	it.each(HANDLERS)("ADMIN can call %s", async (handler) => {
		await expect(canCall(handler, UserRole.ADMIN)).resolves.toBe(true);
	});

	it.each([
		UserRole.SELLER,
		UserRole.INVENTORY,
		UserRole.BILLING,
	])("%s gets 403 on every report", async (role) => {
		for (const handler of HANDLERS) {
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

async function validate(
	metatype:
		| typeof ReportPeriodDto
		| typeof ProductMovementQueryDto
		| typeof RoiByEntryQueryDto,
	value: Record<string, string>,
) {
	return pipe.transform(value, { type: "query", metatype });
}

describe("report query validation", () => {
	it.each([
		ReportPeriodDto,
		ProductMovementQueryDto,
		RoiByEntryQueryDto,
	])("%o requires from and to", async (metatype) => {
		await expect(validate(metatype, {})).rejects.toBeInstanceOf(
			BadRequestException,
		);
		await expect(
			validate(metatype, { from: "2026-03-01" }),
		).rejects.toBeInstanceOf(BadRequestException);
		await expect(
			validate(metatype, { from: "2026-03-01", to: "ayer" }),
		).rejects.toBeInstanceOf(BadRequestException);
	});

	it("accepts a period with order, limit and productId", async () => {
		await expect(
			validate(ProductMovementQueryDto, {
				from: "2026-03-01",
				to: "2026-03-31",
				order: "bottom",
				limit: "5",
			}),
		).resolves.toMatchObject({ order: "bottom", limit: 5 });
		await expect(
			validate(RoiByEntryQueryDto, {
				from: "2026-03-01",
				to: "2026-03-31",
				productId: "prod-1",
			}),
		).resolves.toMatchObject({ productId: "prod-1" });
	});

	it.each([
		["150", 150],
		["2000", 2000],
		["all", "all"],
	])("BR-RPT-01: accepts product-movement limit=%s", async (limit, parsed) => {
		await expect(
			validate(ProductMovementQueryDto, {
				from: "2026-03-01",
				to: "2026-03-31",
				limit,
			}),
		).resolves.toMatchObject({ limit: parsed });
	});

	it.each<Record<string, string>>([
		{ order: "middle" },
		{ limit: "0" },
		{ limit: "2001" },
		{ limit: "2.5" },
		{ limit: "todos" },
	])("rejects product-movement %o", async (extra) => {
		await expect(
			validate(ProductMovementQueryDto, {
				from: "2026-03-01",
				to: "2026-03-31",
				...extra,
			}),
		).rejects.toBeInstanceOf(BadRequestException);
	});
});
