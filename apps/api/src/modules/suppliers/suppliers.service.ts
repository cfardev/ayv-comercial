import {
	BadRequestException,
	ConflictException,
	Injectable,
	NotFoundException,
} from "@nestjs/common";
import { Prisma } from "../../../generated/prisma/client.js";
import { PrismaService } from "../../common/prisma/prisma.service.js";
import {
	type CreateSupplierDto,
	normalizeRuc,
} from "./dto/create-supplier.dto.js";
import type { UpdateSupplierDto } from "./dto/update-supplier.dto.js";
import type { SupplierEntity } from "./entities/supplier.entity.js";
import type { SupplierSummaryEntity } from "./entities/supplier-summary.entity.js";
import type {
	PaginatedResult,
	SupplierFilters,
} from "./interfaces/supplier-filters.interface.js";

const PICKER_DEFAULT_LIMIT = 50;

@Injectable()
export class SuppliersService {
	constructor(private readonly prisma: PrismaService) {}

	private toEntity(row: {
		id: string;
		name: string;
		ruc: string;
		contactName: string | null;
		phone: string | null;
		email: string | null;
		address: string | null;
		status: boolean;
		createdAt: Date;
		updatedAt: Date;
	}): SupplierEntity {
		return {
			id: row.id,
			name: row.name,
			ruc: row.ruc,
			contactName: row.contactName,
			phone: row.phone,
			email: row.email,
			address: row.address,
			status: row.status,
			createdAt: row.createdAt,
			updatedAt: row.updatedAt,
		};
	}

	private normalizeOptional(value?: string | null): string | null | undefined {
		if (value === undefined) return undefined;
		if (value === null) return null;
		const trimmed = value.trim();
		return trimmed.length > 0 ? trimmed : null;
	}

	private async assertNameUnique(
		name: string,
		excludeId?: string,
	): Promise<void> {
		const existing = await this.prisma.supplier.findFirst({
			where: {
				name: { equals: name, mode: "insensitive" },
				...(excludeId ? { id: { not: excludeId } } : {}),
			},
		});

		if (existing) {
			throw new ConflictException(
				`Ya existe un proveedor con el nombre "${name}".`,
			);
		}
	}

	private async assertRucUnique(
		ruc: string,
		excludeId?: string,
	): Promise<void> {
		const existing = await this.prisma.supplier.findFirst({
			where: {
				ruc: { equals: ruc, mode: "insensitive" },
				...(excludeId ? { id: { not: excludeId } } : {}),
			},
		});

		if (existing) {
			throw new ConflictException(
				`Ya existe un proveedor con el RUC "${ruc}".`,
			);
		}
	}

	async findAll(
		filters: SupplierFilters,
	): Promise<PaginatedResult<SupplierEntity>> {
		const page = Math.max(1, filters.page ?? 1);
		const limit = Math.min(100, Math.max(1, filters.limit ?? 10));
		const skip = (page - 1) * limit;
		const rawStatus = filters.status ?? "true";

		const where: Prisma.SupplierWhereInput = {};

		if (filters.search?.trim()) {
			const term = filters.search.trim();
			where.OR = [
				{ name: { contains: term, mode: "insensitive" } },
				{ ruc: { contains: normalizeRuc(term) } },
				{ contactName: { contains: term, mode: "insensitive" } },
				{ email: { contains: term, mode: "insensitive" } },
				{ phone: { contains: term, mode: "insensitive" } },
			];
		}

		if (rawStatus !== "ALL") {
			where.status = rawStatus === "true";
		}

		const [rows, total] = await Promise.all([
			this.prisma.supplier.findMany({
				where,
				skip,
				take: limit,
				orderBy: { name: "asc" },
			}),
			this.prisma.supplier.count({ where }),
		]);

		return {
			data: rows.map((row) => this.toEntity(row)),
			total,
			page,
			limit,
			totalPages: Math.ceil(total / limit),
		};
	}

	/** Active suppliers for the inventory-entry selector. */
	async findForPicker(query: {
		search?: string;
		limit?: number;
	}): Promise<SupplierSummaryEntity[]> {
		const limit = Math.min(
			100,
			Math.max(1, query.limit ?? PICKER_DEFAULT_LIMIT),
		);
		const where: Prisma.SupplierWhereInput = { status: true };

		if (query.search?.trim()) {
			const term = query.search.trim();
			where.OR = [
				{ name: { contains: term, mode: "insensitive" } },
				{ ruc: { contains: normalizeRuc(term) } },
			];
		}

		return this.prisma.supplier.findMany({
			where,
			orderBy: { name: "asc" },
			take: limit,
			select: { id: true, name: true, ruc: true },
		});
	}

	async findOne(id: string): Promise<SupplierEntity> {
		const supplier = await this.prisma.supplier.findUnique({ where: { id } });
		if (!supplier) {
			throw new NotFoundException(`Proveedor con id "${id}" no encontrado.`);
		}

		return this.toEntity(supplier);
	}

	async create(
		dto: CreateSupplierDto,
		actorId: string,
	): Promise<SupplierEntity> {
		const name = dto.name.trim();
		const ruc = dto.ruc;

		await this.assertNameUnique(name);
		await this.assertRucUnique(ruc);

		const supplier = await this.prisma.supplier.create({
			data: {
				name,
				ruc,
				contactName: this.normalizeOptional(dto.contactName) ?? null,
				phone: this.normalizeOptional(dto.phone) ?? null,
				email: this.normalizeOptional(dto.email) ?? null,
				address: this.normalizeOptional(dto.address) ?? null,
				status: true,
			},
		});

		await this.prisma.userAuditLog.create({
			data: {
				userId: actorId,
				actorId,
				action: "SUPPLIER_CREATED",
				details: { supplierId: supplier.id, name: supplier.name },
			},
		});

		return this.toEntity(supplier);
	}

	async update(
		id: string,
		dto: UpdateSupplierDto,
		actorId: string,
	): Promise<SupplierEntity> {
		const existing = await this.prisma.supplier.findUnique({ where: { id } });
		if (!existing) {
			throw new NotFoundException(`Proveedor con id "${id}" no encontrado.`);
		}

		const nextName = dto.name !== undefined ? dto.name.trim() : existing.name;
		const nextRuc = dto.ruc ?? existing.ruc;

		if (dto.name !== undefined && nextName !== existing.name) {
			await this.assertNameUnique(nextName, id);
		}

		if (dto.ruc !== undefined && nextRuc !== existing.ruc) {
			await this.assertRucUnique(nextRuc, id);
		}

		const updated = await this.prisma.supplier.update({
			where: { id },
			data: {
				...(dto.name !== undefined ? { name: nextName } : {}),
				...(dto.ruc !== undefined ? { ruc: nextRuc } : {}),
				...(dto.contactName !== undefined
					? { contactName: this.normalizeOptional(dto.contactName) }
					: {}),
				...(dto.phone !== undefined
					? { phone: this.normalizeOptional(dto.phone) }
					: {}),
				...(dto.email !== undefined
					? { email: this.normalizeOptional(dto.email) }
					: {}),
				...(dto.address !== undefined
					? { address: this.normalizeOptional(dto.address) }
					: {}),
			},
		});

		await this.prisma.userAuditLog.create({
			data: {
				userId: actorId,
				actorId,
				action: "SUPPLIER_UPDATED",
				details: { supplierId: id },
			},
		});

		return this.toEntity(updated);
	}

	async deactivate(id: string, actorId: string): Promise<SupplierEntity> {
		const existing = await this.prisma.supplier.findUnique({ where: { id } });
		if (!existing) {
			throw new NotFoundException(`Proveedor con id "${id}" no encontrado.`);
		}

		if (!existing.status) {
			throw new BadRequestException("El proveedor ya está inactivo.");
		}

		const updated = await this.prisma.supplier.update({
			where: { id },
			data: { status: false },
		});

		await this.prisma.userAuditLog.create({
			data: {
				userId: actorId,
				actorId,
				action: "SUPPLIER_DEACTIVATED",
				details: { supplierId: id },
			},
		});

		return this.toEntity(updated);
	}

	async reactivate(id: string, actorId: string): Promise<SupplierEntity> {
		const existing = await this.prisma.supplier.findUnique({ where: { id } });
		if (!existing) {
			throw new NotFoundException(`Proveedor con id "${id}" no encontrado.`);
		}

		if (existing.status) {
			throw new BadRequestException("El proveedor ya está activo.");
		}

		const updated = await this.prisma.supplier.update({
			where: { id },
			data: { status: true },
		});

		await this.prisma.userAuditLog.create({
			data: {
				userId: actorId,
				actorId,
				action: "SUPPLIER_REACTIVATED",
				details: { supplierId: id },
			},
		});

		return this.toEntity(updated);
	}
}
