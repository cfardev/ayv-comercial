import {
	BadRequestException,
	ConflictException,
	NotFoundException,
} from "@nestjs/common";
import { Test } from "@nestjs/testing";
import bcrypt from "bcryptjs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PrismaService } from "../../common/prisma/prisma.service.js";
import {
	EMAIL_TAKEN,
	LAST_ADMIN,
	USERNAME_TAKEN,
	UsersService,
} from "./users.service.js";

function makePrismaMock() {
	const prisma = {
		user: {
			findMany: vi.fn(),
			count: vi.fn(),
			findUnique: vi.fn(),
			create: vi.fn(),
			update: vi.fn(),
		},
		$executeRaw: vi.fn(),
		// The transaction client is the same mock; the lock itself is tested on real Postgres.
		$transaction: vi.fn((write: (tx: unknown) => unknown) => write(prisma)),
	};
	return prisma;
}

/** What Prisma throws when a unique index rejects the write. */
function uniqueViolation(column: string) {
	return Object.assign(
		new Error(`Unique constraint failed on the fields: (\`${column}\`)`),
		{ code: "P2002" },
	);
}

const actorId = "admin-1";

const storedSeller = {
	id: "user-2",
	fullName: "Ana López",
	username: "ana",
	email: null,
	status: "ACTIVE" as const,
	role: "SELLER" as const,
	createdAt: new Date("2026-12-01T10:00:00Z"),
	updatedAt: new Date("2026-12-01T10:00:00Z"),
};

const storedAdmin = {
	...storedSeller,
	id: "admin-2",
	fullName: "Roxana Varela",
	username: "roxana",
	role: "ADMIN" as const,
};

const newUser = {
	fullName: "Marbely López",
	username: "marbely",
	email: null,
	password: "Facturas2026",
	role: "BILLING" as const,
};

describe("UsersService", () => {
	let service: UsersService;
	let prisma: ReturnType<typeof makePrismaMock>;

	beforeEach(async () => {
		prisma = makePrismaMock();
		prisma.user.create.mockImplementation(({ data }) => ({
			...storedSeller,
			...data,
			id: "user-new",
		}));
		prisma.user.update.mockImplementation(({ data }) => ({
			...storedSeller,
			...data,
		}));

		const moduleRef = await Test.createTestingModule({
			providers: [UsersService, { provide: PrismaService, useValue: prisma }],
		}).compile();
		service = moduleRef.get(UsersService);
	});

	const createData = () => prisma.user.create.mock.calls[0][0].data;
	const updateData = () => prisma.user.update.mock.calls[0][0].data;

	describe("create", () => {
		it("stores a bcrypt hash, never the plain password, and logs the action", async () => {
			await service.create(newUser, actorId);

			const data = createData();
			expect(data.password).not.toBe(newUser.password);
			expect(await bcrypt.compare(newUser.password, data.password)).toBe(true);
			expect(data).toMatchObject({
				fullName: "Marbely López",
				username: "marbely",
				email: null,
				role: "BILLING",
				auditLogs: { create: { actorId, action: "USER_CREATED" } },
			});
			expect(JSON.stringify(data.auditLogs)).not.toContain(newUser.password);
		});

		it("never selects the password hash for the response", async () => {
			await service.create(newUser, actorId);

			const { select } = prisma.user.create.mock.calls[0][0];
			expect(select.password).toBeUndefined();
			expect(select).toMatchObject({ id: true, username: true });
		});

		it("returns the role with its Spanish label", async () => {
			const user = await service.create(newUser, actorId);

			expect(user.role).toEqual({ slug: "BILLING", name: "Facturador" });
		});

		it("rejects a duplicate username with 409", async () => {
			prisma.user.create.mockRejectedValue(uniqueViolation("username"));

			const promise = service.create(newUser, actorId);

			await expect(promise).rejects.toThrow(ConflictException);
			await expect(promise).rejects.toThrow(USERNAME_TAKEN);
		});

		it("rejects a duplicate email with 409", async () => {
			prisma.user.create.mockRejectedValue(uniqueViolation("email"));

			await expect(
				service.create({ ...newUser, email: "ana@ayv.test" }, actorId),
			).rejects.toThrow(EMAIL_TAKEN);
		});

		it("rethrows any other database error", async () => {
			prisma.user.create.mockRejectedValue(new Error("connection lost"));

			await expect(service.create(newUser, actorId)).rejects.toThrow(
				"connection lost",
			);
		});
	});

	describe("findAll", () => {
		beforeEach(() => {
			prisma.user.findMany.mockResolvedValue([storedSeller]);
			prisma.user.count.mockResolvedValue(1);
		});

		const where = () => prisma.user.findMany.mock.calls[0][0].where;

		it("lists only active users by default, 10 per page", async () => {
			const result = await service.findAll({});

			expect(where()).toEqual({ status: "ACTIVE" });
			expect(prisma.user.findMany.mock.calls[0][0]).toMatchObject({
				skip: 0,
				take: 10,
			});
			expect(result).toMatchObject({ total: 1, page: 1, totalPages: 1 });
			expect(prisma.user.findMany.mock.calls[0][0].select.password).toBe(
				undefined,
			);
		});

		it("searches by name or username and filters by role and status", async () => {
			await service.findAll({
				search: " ana ",
				role: "SELLER",
				status: "false",
				page: 2,
				limit: 5,
			});

			expect(where()).toEqual({
				OR: [
					{ fullName: { contains: "ana", mode: "insensitive" } },
					{ username: { contains: "ana", mode: "insensitive" } },
				],
				role: "SELLER",
				status: "INACTIVE",
			});
			expect(prisma.user.findMany.mock.calls[0][0]).toMatchObject({
				skip: 5,
				take: 5,
			});
		});

		it("lists every user with status ALL", async () => {
			await service.findAll({ status: "ALL" });

			expect(where()).toEqual({});
		});
	});

	describe("findOne", () => {
		it("returns 404 for an unknown user", async () => {
			prisma.user.findUnique.mockResolvedValue(null);

			await expect(service.findOne("missing")).rejects.toThrow(
				NotFoundException,
			);
		});
	});

	describe("update", () => {
		it("saves only the fields sent and logs them", async () => {
			prisma.user.findUnique.mockResolvedValue(storedSeller);

			await service.update(
				storedSeller.id,
				{ fullName: "Ana María López", email: null },
				actorId,
			);

			expect(updateData()).toMatchObject({
				fullName: "Ana María López",
				email: null,
				username: undefined,
				role: undefined,
				auditLogs: {
					create: {
						actorId,
						action: "USER_UPDATED",
						details: {
							changes: { fullName: "Ana María López", email: null },
						},
					},
				},
			});
		});

		it("rejects a username already taken with 409", async () => {
			prisma.user.findUnique.mockResolvedValue(storedSeller);
			prisma.user.update.mockRejectedValue(uniqueViolation("username"));

			await expect(
				service.update(storedSeller.id, { username: "roxana" }, actorId),
			).rejects.toThrow(USERNAME_TAKEN);
		});

		it("rejects removing the ADMIN role from the last active admin", async () => {
			prisma.user.findUnique.mockResolvedValue(storedAdmin);
			prisma.user.count.mockResolvedValue(0);

			const promise = service.update(
				storedAdmin.id,
				{ role: "SELLER" },
				actorId,
			);

			await expect(promise).rejects.toThrow(BadRequestException);
			await expect(promise).rejects.toThrow(LAST_ADMIN);
			expect(prisma.user.update).not.toHaveBeenCalled();
		});

		it("allows changing an admin's role while another admin stays active", async () => {
			prisma.user.findUnique.mockResolvedValue(storedAdmin);
			prisma.user.count.mockResolvedValue(1);

			await service.update(storedAdmin.id, { role: "SELLER" }, actorId);

			expect(prisma.user.count).toHaveBeenCalledWith({
				where: { role: "ADMIN", status: "ACTIVE", id: { not: storedAdmin.id } },
			});
			expect(updateData()).toMatchObject({ role: "SELLER" });
		});
	});

	describe("deactivate", () => {
		it("rejects deactivating yourself", async () => {
			await expect(service.deactivate(actorId, actorId)).rejects.toThrow(
				"No puedes desactivar tu propio usuario",
			);
			expect(prisma.user.update).not.toHaveBeenCalled();
		});

		it("rejects deactivating the last active admin", async () => {
			prisma.user.findUnique.mockResolvedValue(storedAdmin);
			prisma.user.count.mockResolvedValue(0);

			const promise = service.deactivate(storedAdmin.id, actorId);

			await expect(promise).rejects.toThrow(BadRequestException);
			await expect(promise).rejects.toThrow(LAST_ADMIN);
			expect(prisma.user.update).not.toHaveBeenCalled();
		});

		it("deactivates another admin while one more stays active", async () => {
			prisma.user.findUnique.mockResolvedValue(storedAdmin);
			prisma.user.count.mockResolvedValue(1);

			await service.deactivate(storedAdmin.id, actorId);

			expect(updateData()).toMatchObject({ status: "INACTIVE" });
		});

		it("deactivates a seller and logs the action", async () => {
			prisma.user.findUnique.mockResolvedValue(storedSeller);

			const user = await service.deactivate(storedSeller.id, actorId);

			expect(user.status).toBe("INACTIVE");
			expect(updateData()).toEqual({
				status: "INACTIVE",
				auditLogs: { create: { actorId, action: "USER_DEACTIVATED" } },
			});
			expect(prisma.user.count).not.toHaveBeenCalled();
		});

		it("rejects a user that is already inactive", async () => {
			prisma.user.findUnique.mockResolvedValue({
				...storedSeller,
				status: "INACTIVE",
			});

			await expect(
				service.deactivate(storedSeller.id, actorId),
			).rejects.toThrow("El usuario ya está inactivo");
		});
	});

	describe("reactivate", () => {
		it("reactivates an inactive user and logs the action", async () => {
			prisma.user.findUnique.mockResolvedValue({
				...storedSeller,
				status: "INACTIVE",
			});

			await service.reactivate(storedSeller.id, actorId);

			expect(updateData()).toEqual({
				status: "ACTIVE",
				auditLogs: { create: { actorId, action: "USER_REACTIVATED" } },
			});
		});

		it("rejects a user that is already active", async () => {
			prisma.user.findUnique.mockResolvedValue(storedSeller);

			await expect(
				service.reactivate(storedSeller.id, actorId),
			).rejects.toThrow("El usuario ya está activo");
		});
	});

	describe("resetPassword", () => {
		it("stores the bcrypt hash, never the plain text, and lifts the lockout", async () => {
			prisma.user.findUnique.mockResolvedValue(storedSeller);

			await service.resetPassword(
				storedSeller.id,
				{ password: "NuevaClave2026" },
				actorId,
			);

			const data = updateData();
			expect(data.password).not.toBe("NuevaClave2026");
			expect(await bcrypt.compare("NuevaClave2026", data.password)).toBe(true);
			expect(data).toMatchObject({
				failedAttempts: 0,
				lockoutUntil: null,
				auditLogs: { create: { actorId, action: "USER_PASSWORD_RESET" } },
			});
			expect(JSON.stringify(data.auditLogs)).not.toContain("NuevaClave2026");
			expect(prisma.user.update.mock.calls[0][0].select.password).toBe(
				undefined,
			);
		});

		it("returns 404 for an unknown user", async () => {
			prisma.user.findUnique.mockResolvedValue(null);

			await expect(
				service.resetPassword(
					"missing",
					{ password: "NuevaClave2026" },
					actorId,
				),
			).rejects.toThrow(NotFoundException);
			expect(prisma.user.update).not.toHaveBeenCalled();
		});
	});
});
