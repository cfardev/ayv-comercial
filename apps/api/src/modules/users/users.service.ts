import {
	BadRequestException,
	ConflictException,
	Injectable,
	NotFoundException,
} from "@nestjs/common";
import bcrypt from "bcryptjs";
import {
	type Prisma,
	UserRole,
	UserStatus,
} from "../../../generated/prisma/client.js";
import { userRoleToResponse } from "../../common/constants/user-role-labels.js";
import { PrismaService } from "../../common/prisma/prisma.service.js";
import type { CreateUserDto } from "./dto/create-user.dto.js";
import type { ResetPasswordDto } from "./dto/reset-password.dto.js";
import type { UpdateUserDto } from "./dto/update-user.dto.js";
import type { UserEntity } from "./entities/user.entity.js";
import type {
	PaginatedResult,
	UserFilters,
} from "./interfaces/user-filters.interface.js";

const BCRYPT_ROUNDS = 12;

/** Every read and write selects these columns, so the password hash never leaves the service. */
const USER_SELECT = {
	id: true,
	fullName: true,
	username: true,
	email: true,
	status: true,
	role: true,
	createdAt: true,
	updatedAt: true,
} satisfies Prisma.UserSelect;

type UserRow = Prisma.UserGetPayload<{ select: typeof USER_SELECT }>;

export const USERNAME_TAKEN = "Ya existe un usuario con ese nombre de usuario";
export const EMAIL_TAKEN = "Ya existe un usuario con ese correo";
export const LAST_ADMIN =
	"Debe quedar al menos un administrador activo en el sistema";

function toUserEntity(user: UserRow): UserEntity {
	return { ...user, role: userRoleToResponse(user.role) };
}

/** The unique index decides; a P2002 names the column (`username` or `email`) in its message. */
async function conflictOnDuplicate(
	write: () => Promise<UserRow>,
): Promise<UserRow> {
	try {
		return await write();
	} catch (err: unknown) {
		const { code, message } = (err ?? {}) as {
			code?: string;
			message?: string;
		};
		if (code === "P2002") {
			throw new ConflictException(
				message?.includes("email") ? EMAIL_TAKEN : USERNAME_TAKEN,
			);
		}
		throw err;
	}
}

@Injectable()
export class UsersService {
	constructor(private readonly prisma: PrismaService) {}

	async findAll(filters: UserFilters): Promise<PaginatedResult<UserEntity>> {
		const page = filters.page ?? 1;
		const limit = filters.limit ?? 10;
		const status = filters.status ?? "true";
		const search = filters.search?.trim();

		const where: Prisma.UserWhereInput = {
			...(search
				? {
						OR: [
							{ fullName: { contains: search, mode: "insensitive" } },
							{ username: { contains: search, mode: "insensitive" } },
						],
					}
				: {}),
			...(filters.role ? { role: filters.role } : {}),
			...(status !== "ALL"
				? {
						status: status === "true" ? UserStatus.ACTIVE : UserStatus.INACTIVE,
					}
				: {}),
		};

		const [data, total] = await Promise.all([
			this.prisma.user.findMany({
				where,
				select: USER_SELECT,
				skip: (page - 1) * limit,
				take: limit,
				orderBy: { fullName: "asc" },
			}),
			this.prisma.user.count({ where }),
		]);

		return {
			data: data.map(toUserEntity),
			total,
			page,
			limit,
			totalPages: Math.ceil(total / limit),
		};
	}

	async findOne(id: string): Promise<UserEntity> {
		return toUserEntity(await this.findRow(id));
	}

	async create(dto: CreateUserDto, actorId: string): Promise<UserEntity> {
		const password = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);

		const user = await conflictOnDuplicate(() =>
			this.prisma.user.create({
				data: {
					fullName: dto.fullName,
					username: dto.username,
					email: dto.email || null,
					password,
					role: dto.role,
					auditLogs: {
						create: {
							actorId,
							action: "USER_CREATED",
							details: { username: dto.username, role: dto.role },
						},
					},
				},
				select: USER_SELECT,
			}),
		);

		return toUserEntity(user);
	}

	async update(
		id: string,
		dto: UpdateUserDto,
		actorId: string,
	): Promise<UserEntity> {
		const existing = await this.findRow(id);
		if (dto.role && dto.role !== UserRole.ADMIN) {
			await this.assertAnotherActiveAdmin(existing);
		}

		const changes = {
			fullName: dto.fullName,
			username: dto.username,
			email: dto.email === undefined ? undefined : dto.email || null,
			role: dto.role,
		};

		const user = await conflictOnDuplicate(() =>
			this.prisma.user.update({
				where: { id },
				data: {
					...changes,
					auditLogs: {
						create: {
							actorId,
							action: "USER_UPDATED",
							// JSON drops the undefined keys: only the fields sent are logged.
							details: JSON.parse(JSON.stringify({ changes })),
						},
					},
				},
				select: USER_SELECT,
			}),
		);

		return toUserEntity(user);
	}

	async deactivate(id: string, actorId: string): Promise<UserEntity> {
		if (id === actorId) {
			throw new BadRequestException("No puedes desactivar tu propio usuario");
		}

		const existing = await this.findRow(id);
		if (existing.status === UserStatus.INACTIVE) {
			throw new BadRequestException("El usuario ya está inactivo");
		}
		await this.assertAnotherActiveAdmin(existing);

		return this.setStatus(id, UserStatus.INACTIVE, "USER_DEACTIVATED", actorId);
	}

	async reactivate(id: string, actorId: string): Promise<UserEntity> {
		const existing = await this.findRow(id);
		if (existing.status === UserStatus.ACTIVE) {
			throw new BadRequestException("El usuario ya está activo");
		}

		return this.setStatus(id, UserStatus.ACTIVE, "USER_REACTIVATED", actorId);
	}

	/** Stores only the bcrypt hash; also lifts a login lockout so the user can sign in right away. */
	async resetPassword(
		id: string,
		dto: ResetPasswordDto,
		actorId: string,
	): Promise<UserEntity> {
		await this.findRow(id);
		const password = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);

		const user = await this.prisma.user.update({
			where: { id },
			data: {
				password,
				failedAttempts: 0,
				lockoutUntil: null,
				auditLogs: { create: { actorId, action: "USER_PASSWORD_RESET" } },
			},
			select: USER_SELECT,
		});

		return toUserEntity(user);
	}

	private async findRow(id: string): Promise<UserRow> {
		const user = await this.prisma.user.findUnique({
			where: { id },
			select: USER_SELECT,
		});
		if (!user) {
			throw new NotFoundException("Usuario no encontrado");
		}
		return user;
	}

	/**
	 * Rejects losing an active admin when no other one is left.
	 * shortcut: count-then-write is not atomic; two admins demoting each other at
	 * the same instant could both pass. Upgrade to a serializable transaction if
	 * the shop ever has more than a couple of admins acting concurrently.
	 */
	private async assertAnotherActiveAdmin(user: UserRow): Promise<void> {
		if (user.role !== UserRole.ADMIN || user.status !== UserStatus.ACTIVE) {
			return;
		}
		const otherActiveAdmins = await this.prisma.user.count({
			where: {
				role: UserRole.ADMIN,
				status: UserStatus.ACTIVE,
				id: { not: user.id },
			},
		});
		if (otherActiveAdmins === 0) {
			throw new BadRequestException(LAST_ADMIN);
		}
	}

	private async setStatus(
		id: string,
		status: UserStatus,
		action: string,
		actorId: string,
	): Promise<UserEntity> {
		const user = await this.prisma.user.update({
			where: { id },
			data: { status, auditLogs: { create: { actorId, action } } },
			select: USER_SELECT,
		});
		return toUserEntity(user);
	}
}
