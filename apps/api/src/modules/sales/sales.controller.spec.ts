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
import { CreateSaleDto } from "./dto/create-sale.dto.js";
import { ListSalesDto } from "./dto/list-sales.dto.js";
import { RejectSaleDto } from "./dto/reject-sale.dto.js";
import { SalesController } from "./sales.controller.js";

type Handler = keyof SalesController;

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
		getHandler: () => SalesController.prototype[handler],
		getClass: () => SalesController,
	} as unknown as ExecutionContext;
	return guard.canActivate(context);
}

const ALL_HANDLERS: Handler[] = ["findAll", "findOne", "create", "update"];
const AUTHORIZATION_HANDLERS: Handler[] = [
	"findPendingAuthorization",
	"authorize",
	"reject",
];

describe("SalesController permissions", () => {
	it.each([
		UserRole.ADMIN,
		UserRole.SELLER,
	])("%s can use every endpoint", async (role) => {
		for (const handler of ALL_HANDLERS) {
			await expect(canCall(handler, role)).resolves.toBe(true);
		}
	});

	it.each([
		UserRole.INVENTORY,
		UserRole.BILLING,
	])("%s gets 403 on every endpoint", async (role) => {
		for (const handler of [...ALL_HANDLERS, ...AUTHORIZATION_HANDLERS]) {
			await expect(canCall(handler, role)).rejects.toBeInstanceOf(
				ForbiddenException,
			);
		}
	});
});

describe("Authorization queue permissions (sales:authorize)", () => {
	it("ADMIN can list, authorize and reject", async () => {
		for (const handler of AUTHORIZATION_HANDLERS) {
			await expect(canCall(handler, UserRole.ADMIN)).resolves.toBe(true);
		}
	});

	it("a SELLER gets 403 on the queue, authorize and reject", async () => {
		for (const handler of AUTHORIZATION_HANDLERS) {
			await expect(canCall(handler, UserRole.SELLER)).rejects.toBeInstanceOf(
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

async function messagesFor(
	metatype: typeof CreateSaleDto | typeof ListSalesDto | typeof RejectSaleDto,
	value: unknown,
): Promise<string[]> {
	try {
		await pipe.transform(value, {
			type: metatype === ListSalesDto ? "query" : "body",
			metatype,
		});
	} catch (error) {
		expect(error).toBeInstanceOf(BadRequestException);
		return (
			(error as BadRequestException).getResponse() as { message: string[] }
		).message;
	}
	throw new Error("Expected the input to be rejected");
}

const validBody = {
	customerId: "customer-1",
	shippingAddress: "Del parque 2c al sur",
	items: [
		{ productId: "prod-1", warehouseId: "warehouse-1", quantity: 2 },
		{
			productId: "prod-2",
			warehouseId: "warehouse-2",
			quantity: 1,
			unitDiscount: 99.99,
		},
	],
};

describe("CreateSaleDto validation", () => {
	it("accepts a valid sale; the discount is optional", async () => {
		const dto: CreateSaleDto = await pipe.transform(validBody, {
			type: "body",
			metatype: CreateSaleDto,
		});
		expect(dto.items[0].unitDiscount).toBeUndefined();
		expect(dto.items[1].unitDiscount).toBe(99.99);
	});

	it("BR-SAL-05: rejects a line with quantity 0 or without a warehouse", async () => {
		const messages = await messagesFor(CreateSaleDto, {
			...validBody,
			items: [{ productId: "prod-1", warehouseId: "", quantity: 0 }],
		});
		expect(messages).toEqual(
			expect.arrayContaining([
				"items.0.La cantidad debe ser al menos 1.",
				"items.0.Selecciona una bodega.",
			]),
		);
	});

	it("BR-SAL-02: rejects a negative discount or one with more than 2 decimals", async () => {
		const messages = await messagesFor(CreateSaleDto, {
			...validBody,
			items: [
				{ productId: "p", warehouseId: "w", quantity: 1, unitDiscount: -1 },
				{ productId: "p", warehouseId: "w", quantity: 1, unitDiscount: 1.005 },
			],
		});
		expect(messages).toEqual(
			expect.arrayContaining([
				"items.0.El descuento no puede ser negativo.",
				"items.1.El descuento debe ser un número con hasta 2 decimales.",
			]),
		);
	});

	it("rejects a sale without customer or lines", async () => {
		const messages = await messagesFor(CreateSaleDto, {
			customerId: "",
			items: [],
		});
		expect(messages).toEqual(
			expect.arrayContaining([
				"Selecciona un cliente.",
				"Agrega al menos un producto.",
			]),
		);
	});

	it("rejects a unitPrice sent by the client (BR-SAL-01: the price comes from the product)", async () => {
		const messages = await messagesFor(CreateSaleDto, {
			...validBody,
			items: [{ ...validBody.items[0], unitPrice: 1 }],
		});
		expect(messages).toContain("items.0.property unitPrice should not exist");
	});
});

describe("ListSalesDto validation", () => {
	it("rejects an unknown status and a limit over 100", async () => {
		const messages = await messagesFor(ListSalesDto, {
			status: "CANCELLED",
			limit: "500",
		});
		expect(messages).toEqual(
			expect.arrayContaining([
				"El estado de la venta no es válido.",
				"El límite máximo es 100.",
			]),
		);
	});
});

describe("RejectSaleDto validation", () => {
	it("BR-SAL-06: rejecting without a reason is a 400", async () => {
		expect(await messagesFor(RejectSaleDto, {})).toEqual(
			expect.arrayContaining(["Escribe el motivo del rechazo."]),
		);
	});

	it.each([
		["shorter than 5 characters once trimmed", "  abcd  "],
		["longer than 300 characters", "a".repeat(301)],
	])("rejects a reason %s", async (_, reason) => {
		expect(await messagesFor(RejectSaleDto, { reason })).toEqual([
			"El motivo debe tener entre 5 y 300 caracteres.",
		]);
	});

	it("accepts a reason of 5 to 300 characters and trims it", async () => {
		const dto: RejectSaleDto = await pipe.transform(
			{ reason: "  Descuento muy alto  " },
			{ type: "body", metatype: RejectSaleDto },
		);
		expect(dto.reason).toBe("Descuento muy alto");
	});
});
