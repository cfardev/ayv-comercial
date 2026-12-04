import {
	BadRequestException,
	ConflictException,
	NotFoundException,
} from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PrismaService } from "../../common/prisma/prisma.service.js";
import { SuppliersService } from "./suppliers.service.js";

function makePrismaMock() {
	return {
		supplier: {
			findFirst: vi.fn(),
			findUnique: vi.fn(),
			findMany: vi.fn(),
			count: vi.fn(),
			create: vi.fn(),
			update: vi.fn(),
		},
		userAuditLog: { create: vi.fn() },
	};
}

const actorId = "user-1";

const row = {
	id: "sup-1",
	name: "Distribuidora Andina",
	ruc: "J0310000000001",
	contactName: null,
	phone: null,
	email: null,
	address: null,
	status: true,
	createdAt: new Date("2026-12-01T10:00:00Z"),
	updatedAt: new Date("2026-12-01T10:00:00Z"),
};

describe("SuppliersService", () => {
	let service: SuppliersService;
	let prisma: ReturnType<typeof makePrismaMock>;

	beforeEach(async () => {
		prisma = makePrismaMock();
		const moduleRef = await Test.createTestingModule({
			providers: [
				SuppliersService,
				{ provide: PrismaService, useValue: prisma },
			],
		}).compile();
		service = moduleRef.get(SuppliersService);
	});

	describe("create", () => {
		it("creates an active supplier, blanks optional fields to null and logs the action", async () => {
			prisma.supplier.findFirst.mockResolvedValue(null);
			prisma.supplier.create.mockImplementation(({ data }) => ({
				...row,
				...data,
			}));

			const result = await service.create(
				{
					name: "  Distribuidora Andina ",
					ruc: "J0310000000001",
					contactName: "Ana Pérez",
					email: "  ",
				},
				actorId,
			);

			expect(prisma.supplier.create).toHaveBeenCalledWith({
				data: {
					name: "Distribuidora Andina",
					ruc: "J0310000000001",
					contactName: "Ana Pérez",
					phone: null,
					email: null,
					address: null,
					status: true,
				},
			});
			expect(result).toMatchObject({
				name: "Distribuidora Andina",
				status: true,
			});
			expect(prisma.userAuditLog.create).toHaveBeenCalledWith(
				expect.objectContaining({
					data: expect.objectContaining({ action: "SUPPLIER_CREATED" }),
				}),
			);
		});

		it("rejects a duplicate name (any case) with 409", async () => {
			prisma.supplier.findFirst.mockResolvedValueOnce(row);

			await expect(
				service.create(
					{ name: "distribuidora andina", ruc: "J0310000000002" },
					actorId,
				),
			).rejects.toThrow(
				new ConflictException(
					'Ya existe un proveedor con el nombre "distribuidora andina".',
				),
			);
			expect(prisma.supplier.create).not.toHaveBeenCalled();
		});

		it("rejects a duplicate RUC with 409", async () => {
			prisma.supplier.findFirst
				.mockResolvedValueOnce(null) // name is free
				.mockResolvedValueOnce(row); // ruc is taken

			await expect(
				service.create(
					{ name: "Otro proveedor", ruc: "J0310000000001" },
					actorId,
				),
			).rejects.toThrow(
				new ConflictException(
					'Ya existe un proveedor con el RUC "J0310000000001".',
				),
			);
			expect(prisma.supplier.create).not.toHaveBeenCalled();
		});
	});

	describe("update", () => {
		it("rejects renaming to another supplier's RUC with 409", async () => {
			prisma.supplier.findUnique.mockResolvedValue(row);
			prisma.supplier.findFirst.mockResolvedValue({
				...row,
				id: "sup-2",
				ruc: "J0310000000009",
			});

			await expect(
				service.update("sup-1", { ruc: "J0310000000009" }, actorId),
			).rejects.toBeInstanceOf(ConflictException);
			expect(prisma.supplier.update).not.toHaveBeenCalled();
		});
	});

	describe("deactivate", () => {
		it("sets an active supplier inactive and logs the action", async () => {
			prisma.supplier.findUnique.mockResolvedValue(row);
			prisma.supplier.update.mockResolvedValue({ ...row, status: false });

			const result = await service.deactivate("sup-1", actorId);

			expect(prisma.supplier.update).toHaveBeenCalledWith({
				where: { id: "sup-1" },
				data: { status: false },
			});
			expect(result.status).toBe(false);
			expect(prisma.userAuditLog.create).toHaveBeenCalledWith(
				expect.objectContaining({
					data: expect.objectContaining({ action: "SUPPLIER_DEACTIVATED" }),
				}),
			);
		});

		it("rejects deactivating an already inactive supplier", async () => {
			prisma.supplier.findUnique.mockResolvedValue({ ...row, status: false });

			await expect(service.deactivate("sup-1", actorId)).rejects.toThrow(
				BadRequestException,
			);
			expect(prisma.supplier.update).not.toHaveBeenCalled();
		});

		it("returns 404 for an unknown supplier", async () => {
			prisma.supplier.findUnique.mockResolvedValue(null);

			await expect(service.deactivate("missing", actorId)).rejects.toThrow(
				NotFoundException,
			);
		});
	});

	describe("findAll", () => {
		it("lists only active suppliers when no status is given", async () => {
			prisma.supplier.findMany.mockResolvedValue([]);
			prisma.supplier.count.mockResolvedValue(0);

			const result = await service.findAll({});

			expect(prisma.supplier.findMany.mock.calls[0][0].where).toEqual({
				status: true,
			});
			expect(result).toMatchObject({ page: 1, limit: 10, total: 0 });
		});
	});

	describe("findForPicker", () => {
		it("returns only active suppliers, matching the search on name or normalized RUC", async () => {
			prisma.supplier.findMany.mockResolvedValue([
				{ id: "sup-1", name: row.name, ruc: row.ruc },
			]);

			const result = await service.findForPicker({ search: "j031-000" });

			expect(prisma.supplier.findMany).toHaveBeenCalledWith({
				where: {
					status: true,
					OR: [
						{ name: { contains: "j031-000", mode: "insensitive" } },
						{ ruc: { contains: "J031000" } },
					],
				},
				orderBy: { name: "asc" },
				take: 50,
				select: { id: true, name: true, ruc: true },
			});
			expect(result).toEqual([{ id: "sup-1", name: row.name, ruc: row.ruc }]);
		});
	});
});
