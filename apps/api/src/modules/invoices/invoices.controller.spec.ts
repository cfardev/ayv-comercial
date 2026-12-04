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
import { CreateInvoiceDto, ListInvoicesDto } from "./dto/index.js";
import { InvoicesController } from "./invoices.controller.js";

type Handler = keyof InvoicesController;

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
		getHandler: () => InvoicesController.prototype[handler],
		getClass: () => InvoicesController,
	} as unknown as ExecutionContext;
	return guard.canActivate(context);
}

const ALL_HANDLERS: Handler[] = ["findPending", "findAll", "findOne", "create"];

describe("InvoicesController permissions", () => {
	it.each([
		UserRole.ADMIN,
		UserRole.BILLING,
	])("%s can use every endpoint", async (role) => {
		for (const handler of ALL_HANDLERS) {
			await expect(canCall(handler, role)).resolves.toBe(true);
		}
	});

	it.each([
		UserRole.SELLER,
		UserRole.INVENTORY,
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

describe("invoice DTOs", () => {
	it("POST needs a sale and accepts nothing else", async () => {
		await expect(
			pipe.transform(
				{ saleId: "" },
				{ type: "body", metatype: CreateInvoiceDto },
			),
		).rejects.toBeInstanceOf(BadRequestException);
		await expect(
			pipe.transform(
				{ saleId: "sale-1", number: 7 },
				{ type: "body", metatype: CreateInvoiceDto },
			),
		).rejects.toBeInstanceOf(BadRequestException);
	});

	it("BR-FAC-06: the number filter accepts the shown form 000012", async () => {
		const dto: ListInvoicesDto = await pipe.transform(
			{ number: "000012" },
			{ type: "query", metatype: ListInvoicesDto },
		);
		expect(dto.number).toBe(12);
	});

	it.each([
		{ number: "abc" },
		{ number: "0" },
		{ limit: "101" },
		{ from: "ayer" },
	])("rejects the list query %j", async (query) => {
		await expect(
			pipe.transform(query, { type: "query", metatype: ListInvoicesDto }),
		).rejects.toBeInstanceOf(BadRequestException);
	});
});
