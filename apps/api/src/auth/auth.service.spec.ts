import { ForbiddenException, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { Test, type TestingModule } from "@nestjs/testing";
import bcrypt from "bcryptjs";
import { PinoLogger } from "nestjs-pino";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { User } from "../../generated/prisma/client.js";
import { PrismaService } from "../common/prisma/prisma.service.js";
import { AuthService } from "./auth.service.js";
import { UserPermissionsService } from "./permissions/user-permissions.service.js";

const PASSWORD = "Ayv12345";
const PASSWORD_HASH = bcrypt.hashSync(PASSWORD, 4);
const IP = "127.0.0.1";

function makeUser(overrides: Partial<User> = {}): User {
	return {
		id: "user-1",
		fullName: "Administrador A&V",
		username: "admin",
		email: null,
		password: PASSWORD_HASH,
		role: "ADMIN",
		status: "ACTIVE",
		failedAttempts: 0,
		lockoutUntil: null,
		createdAt: new Date("2026-01-01T00:00:00Z"),
		updatedAt: new Date("2026-01-01T00:00:00Z"),
		...overrides,
	};
}

function makePrismaMock() {
	return {
		user: {
			findUnique: vi.fn(),
			update: vi.fn(),
		},
		loginAttempt: {
			create: vi.fn(),
		},
	};
}

describe("AuthService", () => {
	let service: AuthService;
	let prisma: ReturnType<typeof makePrismaMock>;
	const jwt = new JwtService({ secret: "test-secret" });

	beforeEach(async () => {
		prisma = makePrismaMock();

		const moduleRef: TestingModule = await Test.createTestingModule({
			providers: [
				AuthService,
				{ provide: PrismaService, useValue: prisma },
				{ provide: JwtService, useValue: jwt },
				{
					provide: UserPermissionsService,
					useValue: {
						getPermissionNamesForUser: vi
							.fn()
							.mockResolvedValue(["users:read"]),
					},
				},
				{
					provide: PinoLogger,
					useValue: { setContext: vi.fn(), info: vi.fn(), warn: vi.fn() },
				},
			],
		}).compile();

		service = moduleRef.get(AuthService);
	});

	describe("validateUser", () => {
		it("returns the user for a valid username and password", async () => {
			const user = makeUser();
			prisma.user.findUnique.mockResolvedValue(user);

			await expect(service.validateUser("admin", PASSWORD, IP)).resolves.toBe(
				user,
			);
			expect(prisma.user.findUnique).toHaveBeenCalledWith({
				where: { username: "admin" },
			});
		});

		it("clears earlier failed attempts after a valid login", async () => {
			prisma.user.findUnique.mockResolvedValue(makeUser({ failedAttempts: 3 }));

			await service.validateUser("admin", PASSWORD, IP);

			expect(prisma.user.update).toHaveBeenCalledWith({
				where: { id: "user-1" },
				data: { failedAttempts: 0, lockoutUntil: null },
			});
		});

		it("rejects a wrong password with the generic message and counts the attempt", async () => {
			prisma.user.findUnique.mockResolvedValue(makeUser({ failedAttempts: 1 }));

			const attempt = service.validateUser("admin", "wrong", IP);

			await expect(attempt).rejects.toThrow(UnauthorizedException);
			await expect(attempt).rejects.toThrow("Usuario o contraseña incorrectos");
			expect(prisma.user.update).toHaveBeenCalledWith({
				where: { id: "user-1" },
				data: { failedAttempts: 2, lockoutUntil: null },
			});
			expect(prisma.loginAttempt.create).toHaveBeenCalledWith({
				data: { ip: IP, userId: "user-1", success: false },
			});
		});

		it("locks the account on the fifth wrong password", async () => {
			prisma.user.findUnique.mockResolvedValue(makeUser({ failedAttempts: 4 }));

			await expect(service.validateUser("admin", "wrong", IP)).rejects.toThrow(
				"Usuario o contraseña incorrectos",
			);
			const { data } = prisma.user.update.mock.calls[0][0];
			expect(data.failedAttempts).toBe(5);
			expect(data.lockoutUntil).toBeInstanceOf(Date);
		});

		it("rejects an unknown username with the same generic message", async () => {
			prisma.user.findUnique.mockResolvedValue(null);

			const attempt = service.validateUser("nobody", PASSWORD, IP);

			await expect(attempt).rejects.toThrow(UnauthorizedException);
			await expect(attempt).rejects.toThrow("Usuario o contraseña incorrectos");
		});

		it("rejects an inactive user with a 401 and the deactivated message", async () => {
			prisma.user.findUnique.mockResolvedValue(
				makeUser({ status: "INACTIVE" }),
			);

			const attempt = service.validateUser("admin", PASSWORD, IP);

			await expect(attempt).rejects.toThrow(UnauthorizedException);
			await expect(attempt).rejects.toThrow(
				"Usuario desactivado. Contacta al administrador.",
			);
		});

		it("does not reveal that an account is inactive to a wrong password", async () => {
			prisma.user.findUnique.mockResolvedValue(
				makeUser({ status: "INACTIVE" }),
			);

			await expect(service.validateUser("admin", "wrong", IP)).rejects.toThrow(
				"Usuario o contraseña incorrectos",
			);
		});

		it("blocks a locked user even with the right password", async () => {
			prisma.user.findUnique.mockResolvedValue(
				makeUser({
					failedAttempts: 5,
					lockoutUntil: new Date(Date.now() + 10 * 60_000),
				}),
			);

			const attempt = service.validateUser("admin", PASSWORD, IP);

			await expect(attempt).rejects.toThrow(ForbiddenException);
			await expect(attempt).rejects.toThrow(
				"Cuenta bloqueada. Intenta en 10 minutos.",
			);
			expect(prisma.user.update).not.toHaveBeenCalled();
		});
	});

	describe("login", () => {
		it("returns the token and the user with username, role and permissions", async () => {
			const response = await service.login(makeUser(), IP);

			expect(response.user).toEqual({
				id: "user-1",
				fullName: "Administrador A&V",
				username: "admin",
				role: { name: "Administrador", slug: "ADMIN" },
				permissions: ["users:read"],
			});
			expect(jwt.verify(response.accessToken)).toMatchObject({
				sub: "user-1",
				username: "admin",
				roleSlug: "ADMIN",
			});
			expect(prisma.loginAttempt.create).toHaveBeenCalledWith({
				data: { ip: IP, userId: "user-1", success: true },
			});
		});
	});

	describe("getMe", () => {
		it("returns the same user shape as the login response", async () => {
			prisma.user.findUnique.mockResolvedValue(makeUser());

			await expect(service.getMe("user-1")).resolves.toEqual({
				id: "user-1",
				fullName: "Administrador A&V",
				username: "admin",
				role: { name: "Administrador", slug: "ADMIN" },
				permissions: ["users:read"],
			});
		});

		it("rejects a token of a user deactivated after it was issued (401)", async () => {
			prisma.user.findUnique.mockResolvedValue(
				makeUser({ status: "INACTIVE" }),
			);

			await expect(service.getMe("user-1")).rejects.toBeInstanceOf(
				UnauthorizedException,
			);
		});
	});
});
