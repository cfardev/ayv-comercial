import {
	BadRequestException,
	ConflictException,
	Injectable,
	NotFoundException,
} from "@nestjs/common";
import type { Customer, Prisma } from "../../../generated/prisma/client.js";
import { PrismaService } from "../../common/prisma/prisma.service.js";
import { CreateCustomerDto } from "./dto/create-customer.dto.js";
import { UpdateCustomerDto } from "./dto/update-customer.dto.js";
import { CustomerEntity } from "./entities/customer.entity.js";
import type {
	CustomerFilters,
	PaginatedResult,
} from "./interfaces/customer-filters.interface.js";

@Injectable()
export class CustomersService {
	constructor(private readonly prisma: PrismaService) {}

	private toEntity(row: Customer): CustomerEntity {
		return row;
	}

	private normalizeOptional(value?: string | null): string | null | undefined {
		if (value === undefined) return undefined;
		if (value === null) return null;
		const trimmed = value.trim();
		return trimmed.length > 0 ? trimmed : null;
	}

	// TODO(T-006): id card / RUC format rules and normalization.
	private async assertIdentityUnique(
		idCard: string | null | undefined,
		ruc: string | null | undefined,
		excludeId?: string,
	): Promise<void> {
		const OR: Prisma.CustomerWhereInput[] = [];
		if (idCard) OR.push({ idCard: { equals: idCard, mode: "insensitive" } });
		if (ruc) OR.push({ ruc: { equals: ruc, mode: "insensitive" } });
		if (OR.length === 0) return;

		const existing = await this.prisma.customer.findFirst({
			where: { OR, ...(excludeId ? { id: { not: excludeId } } : {}) },
		});

		if (existing) {
			throw new ConflictException("Ya existe un cliente con esa cédula o RUC.");
		}
	}

	async findAll(
		filters: CustomerFilters,
	): Promise<PaginatedResult<CustomerEntity>> {
		const page = Math.max(1, filters.page ?? 1);
		const limit = Math.min(100, Math.max(1, filters.limit ?? 20));
		const skip = (page - 1) * limit;
		const rawIsActive = filters.isActive ?? "true";

		const where: Prisma.CustomerWhereInput = {};

		if (filters.search?.trim()) {
			const term = filters.search.trim();
			where.OR = [
				{ name: { contains: term, mode: "insensitive" } },
				{ idCard: { contains: term, mode: "insensitive" } },
				{ ruc: { contains: term, mode: "insensitive" } },
				{ phone: { contains: term, mode: "insensitive" } },
			];
		}

		if (filters.type) {
			where.type = filters.type;
		}

		if (rawIsActive !== "ALL") {
			where.isActive = rawIsActive === "true";
		}

		const [rows, total] = await Promise.all([
			this.prisma.customer.findMany({
				where,
				skip,
				take: limit,
				orderBy: { name: "asc" },
			}),
			this.prisma.customer.count({ where }),
		]);

		return {
			data: rows.map((row) => this.toEntity(row)),
			total,
			page,
			limit,
			totalPages: Math.ceil(total / limit),
		};
	}

	async findOne(id: string): Promise<CustomerEntity> {
		const customer = await this.prisma.customer.findUnique({ where: { id } });
		if (!customer) {
			throw new NotFoundException(`Cliente con id "${id}" no encontrado.`);
		}

		return this.toEntity(customer);
	}

	async create(
		dto: CreateCustomerDto,
		actorId: string,
	): Promise<CustomerEntity> {
		const idCard = this.normalizeOptional(dto.idCard) ?? null;
		const ruc = this.normalizeOptional(dto.ruc) ?? null;
		await this.assertIdentityUnique(idCard, ruc);

		const customer = await this.prisma.customer.create({
			data: {
				type: dto.type,
				name: dto.name.trim(),
				idCard,
				ruc,
				phone: dto.phone.trim(),
				address: this.normalizeOptional(dto.address) ?? null,
				isActive: true,
			},
		});

		await this.prisma.userAuditLog.create({
			data: {
				userId: actorId,
				actorId,
				action: "CUSTOMER_CREATED",
				details: { customerId: customer.id, name: customer.name },
			},
		});

		return this.toEntity(customer);
	}

	async update(
		id: string,
		dto: UpdateCustomerDto,
		actorId: string,
	): Promise<CustomerEntity> {
		const existing = await this.prisma.customer.findUnique({ where: { id } });
		if (!existing) {
			throw new NotFoundException(`Cliente con id "${id}" no encontrado.`);
		}

		const idCard = this.normalizeOptional(dto.idCard);
		const ruc = this.normalizeOptional(dto.ruc);
		await this.assertIdentityUnique(idCard, ruc, id);

		const updated = await this.prisma.customer.update({
			where: { id },
			data: {
				...(dto.type !== undefined ? { type: dto.type } : {}),
				...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
				...(idCard !== undefined ? { idCard } : {}),
				...(ruc !== undefined ? { ruc } : {}),
				...(dto.phone !== undefined ? { phone: dto.phone.trim() } : {}),
				...(dto.address !== undefined
					? { address: this.normalizeOptional(dto.address) }
					: {}),
			},
		});

		await this.prisma.userAuditLog.create({
			data: {
				userId: actorId,
				actorId,
				action: "CUSTOMER_UPDATED",
				details: { customerId: id },
			},
		});

		return this.toEntity(updated);
	}

	async deactivate(id: string, actorId: string): Promise<CustomerEntity> {
		const existing = await this.prisma.customer.findUnique({ where: { id } });
		if (!existing) {
			throw new NotFoundException(`Cliente con id "${id}" no encontrado.`);
		}

		if (!existing.isActive) {
			throw new BadRequestException("El cliente ya está inactivo.");
		}

		// Check if customer has associated sales (for warning purposes)
		const salesCount = await this.prisma.sale.count({
			where: { customerId: id },
		});

		const updated = await this.prisma.customer.update({
			where: { id },
			data: { isActive: false },
		});

		await this.prisma.userAuditLog.create({
			data: {
				userId: actorId,
				actorId,
				action: "CUSTOMER_DEACTIVATED",
				details: { customerId: id, salesCount },
			},
		});

		return this.toEntity(updated);
	}

	async activate(id: string, actorId: string): Promise<CustomerEntity> {
		const existing = await this.prisma.customer.findUnique({ where: { id } });
		if (!existing) {
			throw new NotFoundException(`Cliente con id "${id}" no encontrado.`);
		}

		if (existing.isActive) {
			throw new BadRequestException("El cliente ya está activo.");
		}

		const updated = await this.prisma.customer.update({
			where: { id },
			data: { isActive: true },
		});

		await this.prisma.userAuditLog.create({
			data: {
				userId: actorId,
				actorId,
				action: "CUSTOMER_ACTIVATED",
				details: { customerId: id },
			},
		});

		return this.toEntity(updated);
	}
}
