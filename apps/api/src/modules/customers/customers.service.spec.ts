import {
	BadRequestException,
	ConflictException,
	NotFoundException,
} from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PrismaService } from "../../common/prisma/prisma.service.js";
import { CustomersService } from "./customers.service.js";

function makePrismaMock() {
	return {
		customer: {
			findMany: vi.fn(),
			count: vi.fn(),
			findUnique: vi.fn(),
			create: vi.fn(),
			update: vi.fn(),
		},
		userAuditLog: { create: vi.fn() },
	};
}

const actorId = "user-1";

const storedIndividual = {
	id: "cus-1",
	type: "INDIVIDUAL" as const,
	name: "Juan Pérez",
	idCard: "001-010190-0001A",
	ruc: null,
	phone: "88887777",
	address: null,
	isActive: true,
	createdAt: new Date("2026-12-01T10:00:00Z"),
	updatedAt: new Date("2026-12-01T10:00:00Z"),
};

describe("CustomersService", () => {
	let service: CustomersService;
	let prisma: ReturnType<typeof makePrismaMock>;

	beforeEach(async () => {
		prisma = makePrismaMock();
		prisma.customer.create.mockImplementation(({ data }) => ({
			id: "cus-new",
			...data,
		}));
		prisma.customer.update.mockImplementation(({ data }) => ({
			...storedIndividual,
			...data,
		}));
		prisma.userAuditLog.create.mockResolvedValue({});

		const moduleRef = await Test.createTestingModule({
			providers: [
				CustomersService,
				{ provide: PrismaService, useValue: prisma },
			],
		}).compile();
		service = moduleRef.get(CustomersService);
	});

	const savedData = () => prisma.customer.create.mock.calls[0][0].data;

	describe("validation per type", () => {
		it("rejects a company without RUC", async () => {
			const promise = service.create(
				{ type: "COMPANY", name: "Distribuidora ABC", phone: "22223333" },
				actorId,
			);

			await expect(promise).rejects.toThrow(BadRequestException);
			await expect(promise).rejects.toThrow(
				"El RUC es obligatorio para empresas",
			);
			expect(prisma.customer.create).not.toHaveBeenCalled();
		});

		it("rejects a company whose RUC is not 14 alphanumeric characters", async () => {
			await expect(
				service.create(
					{
						type: "COMPANY",
						name: "Distribuidora ABC",
						ruc: "J031000000001",
						phone: "22223333",
					},
					actorId,
				),
			).rejects.toThrow("El RUC debe tener 14 caracteres alfanuméricos");
			expect(prisma.customer.create).not.toHaveBeenCalled();
		});

		it("saves an individual without id card", async () => {
			await service.create(
				{ type: "INDIVIDUAL", name: "Juan Pérez", phone: "88887777" },
				actorId,
			);

			expect(savedData()).toMatchObject({
				type: "INDIVIDUAL",
				idCard: null,
				ruc: null,
				address: null,
			});
		});

		it("rejects an id card that is not 000-000000-0000X", async () => {
			await expect(
				service.create(
					{
						type: "INDIVIDUAL",
						name: "Juan Pérez",
						idCard: "001-010190-0001",
						phone: "88887777",
					},
					actorId,
				),
			).rejects.toThrow("La cédula debe tener el formato 000-000000-0000X");
		});

		it("keeps only the identity field of the type", async () => {
			await service.create(
				{
					type: "COMPANY",
					name: "Distribuidora ABC",
					idCard: "001-010190-0001A",
					ruc: "J0310000000001",
					phone: "22223333",
				},
				actorId,
			);

			expect(savedData()).toMatchObject({
				idCard: null,
				ruc: "J0310000000001",
			});
		});

		it("checks the RUC against the merged record when an update turns an individual into a company", async () => {
			prisma.customer.findUnique.mockResolvedValue(storedIndividual);

			await expect(
				service.update("cus-1", { type: "COMPANY" }, actorId),
			).rejects.toThrow("El RUC es obligatorio para empresas");
			expect(prisma.customer.update).not.toHaveBeenCalled();
		});

		it("clears the id card when an update turns an individual into a company", async () => {
			prisma.customer.findUnique.mockResolvedValue(storedIndividual);

			await service.update(
				"cus-1",
				{ type: "COMPANY", ruc: "j0310000000001" },
				actorId,
			);

			expect(prisma.customer.update.mock.calls[0][0].data).toMatchObject({
				type: "COMPANY",
				idCard: null,
				ruc: "J0310000000001",
			});
		});

		it("returns 404 when updating a missing customer", async () => {
			prisma.customer.findUnique.mockResolvedValue(null);

			await expect(
				service.update("missing", { name: "X" }, actorId),
			).rejects.toThrow(NotFoundException);
		});
	});

	describe("normalization", () => {
		it.each([
			["0010101900001a", "001-010190-0001A"],
			["001-010190-0001a", "001-010190-0001A"],
			["001-010190-0001A", "001-010190-0001A"],
		])("normalizes the id card %s to %s", async (input, expected) => {
			await service.create(
				{
					type: "INDIVIDUAL",
					name: "Juan Pérez",
					idCard: input,
					phone: "88887777",
				},
				actorId,
			);

			expect(savedData().idCard).toBe(expected);
		});

		it("normalizes the RUC to upper case", async () => {
			await service.create(
				{
					type: "COMPANY",
					name: "Distribuidora ABC",
					ruc: "j0310000000001",
					phone: "22223333",
				},
				actorId,
			);

			expect(savedData().ruc).toBe("J0310000000001");
		});
	});

	describe("duplicates", () => {
		const uniqueViolation = Object.assign(new Error("Unique constraint"), {
			code: "P2002",
		});

		it("returns 409 for a repeated id card", async () => {
			prisma.customer.create.mockRejectedValue(uniqueViolation);

			const promise = service.create(
				{
					type: "INDIVIDUAL",
					name: "Juan Pérez",
					idCard: "0010101900001A",
					phone: "88887777",
				},
				actorId,
			);

			await expect(promise).rejects.toThrow(ConflictException);
			await expect(promise).rejects.toThrow(
				"Ya existe un cliente con esa cédula",
			);
			expect(prisma.userAuditLog.create).not.toHaveBeenCalled();
		});

		it("returns 409 for a repeated RUC", async () => {
			prisma.customer.create.mockRejectedValue(uniqueViolation);

			await expect(
				service.create(
					{
						type: "COMPANY",
						name: "Distribuidora ABC",
						ruc: "J0310000000001",
						phone: "22223333",
					},
					actorId,
				),
			).rejects.toThrow("Ya existe un cliente con ese RUC");
		});

		it("returns 409 when an update takes another customer's id card", async () => {
			prisma.customer.findUnique.mockResolvedValue(storedIndividual);
			prisma.customer.update.mockRejectedValue(uniqueViolation);

			await expect(
				service.update("cus-1", { idCard: "002-020290-0002B" }, actorId),
			).rejects.toThrow(ConflictException);
		});

		it("rethrows other database errors", async () => {
			prisma.customer.create.mockRejectedValue(new Error("connection lost"));

			await expect(
				service.create(
					{ type: "INDIVIDUAL", name: "Juan Pérez", phone: "88887777" },
					actorId,
				),
			).rejects.toThrow("connection lost");
		});
	});

	describe("listing and search", () => {
		beforeEach(() => {
			prisma.customer.findMany.mockResolvedValue([]);
			prisma.customer.count.mockResolvedValue(0);
		});

		it("lists only active customers, 10 per page, by default", async () => {
			const result = await service.findAll({});

			const args = prisma.customer.findMany.mock.calls[0][0];
			expect(args.where).toEqual({ isActive: true });
			expect(args.take).toBe(10);
			expect(result).toMatchObject({ page: 1, limit: 10 });
		});

		it("lists every status with ALL and filters by type", async () => {
			await service.findAll({ status: "ALL", type: "COMPANY" });

			expect(prisma.customer.findMany.mock.calls[0][0].where).toEqual({
				type: "COMPANY",
			});
		});

		it("searches by name, id card, RUC and phone", async () => {
			await service.findAll({ search: " 8888 " });

			const { OR } = prisma.customer.findMany.mock.calls[0][0].where;
			expect(OR).toEqual([
				{ name: { contains: "8888", mode: "insensitive" } },
				{ idCard: { contains: "8888", mode: "insensitive" } },
				{ ruc: { contains: "8888", mode: "insensitive" } },
				{ phone: { contains: "8888" } },
			]);
		});

		it("finds a stored id card typed without dashes", async () => {
			await service.findAll({ search: "0010101900001a" });

			const { OR } = prisma.customer.findMany.mock.calls[0][0].where;
			expect(OR).toContainEqual({ idCard: "001-010190-0001A" });
		});

		it("picker search returns at most 10 active customers", async () => {
			await service.search("juan");

			const args = prisma.customer.findMany.mock.calls[0][0];
			expect(args.where.isActive).toBe(true);
			expect(args.take).toBe(10);
		});
	});
});
