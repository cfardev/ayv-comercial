import {
	BadRequestException,
	ConflictException,
	Injectable,
	NotFoundException,
} from "@nestjs/common";
import {
	type Customer,
	CustomerType,
	type Prisma,
} from "../../../generated/prisma/client.js";
import { PrismaService } from "../../common/prisma/prisma.service.js";
import type { CreateCustomerDto } from "./dto/create-customer.dto.js";
import type { UpdateCustomerDto } from "./dto/update-customer.dto.js";
import type { CustomerEntity } from "./entities/customer.entity.js";
import type {
	CustomerFilters,
	PaginatedResult,
} from "./interfaces/customer-filters.interface.js";

const ID_CARD_PATTERN = /^(\d{3})-?(\d{6})-?(\d{4})([A-Z])$/;
const RUC_PATTERN = /^[A-Z0-9]{14}$/;
const SEARCH_LIMIT = 10;

/** Nicaraguan cédula as 000-000000-0000X, or null when the input does not match. */
function normalizeIdCard(value: string): string | null {
	const match = ID_CARD_PATTERN.exec(value.toUpperCase());
	return match ? `${match[1]}-${match[2]}-${match[3]}${match[4]}` : null;
}

/** Keeps only the identity field that belongs to the type, normalized. */
function resolveIdentity(
	type: CustomerType,
	idCard: string | null,
	ruc: string | null,
): Pick<Customer, "idCard" | "ruc"> {
	if (type === CustomerType.COMPANY) {
		if (!ruc) {
			throw new BadRequestException("El RUC es obligatorio para empresas");
		}
		const normalizedRuc = ruc.toUpperCase();
		if (!RUC_PATTERN.test(normalizedRuc)) {
			throw new BadRequestException(
				"El RUC debe tener 14 caracteres alfanuméricos",
			);
		}
		return { idCard: null, ruc: normalizedRuc };
	}

	if (!idCard) return { idCard: null, ruc: null };
	const normalizedIdCard = normalizeIdCard(idCard);
	if (!normalizedIdCard) {
		throw new BadRequestException(
			"La cédula debe tener el formato 000-000000-0000X",
		);
	}
	return { idCard: normalizedIdCard, ruc: null };
}

/** Maps a unique violation on id_card / ruc to 409; each type stores only one of them. */
async function conflictOnDuplicate(
	type: CustomerType,
	write: () => Promise<Customer>,
): Promise<Customer> {
	try {
		return await write();
	} catch (err: unknown) {
		const code =
			typeof err === "object" && err !== null && "code" in err
				? err.code
				: undefined;
		if (code === "P2002") {
			throw new ConflictException(
				type === CustomerType.COMPANY
					? "Ya existe un cliente con ese RUC"
					: "Ya existe un cliente con esa cédula",
			);
		}
		throw err;
	}
}

function searchWhere(term: string | undefined): Prisma.CustomerWhereInput {
	const q = term?.trim();
	if (!q) return {};

	const OR: Prisma.CustomerWhereInput[] = [
		{ name: { contains: q, mode: "insensitive" } },
		{ idCard: { contains: q, mode: "insensitive" } },
		{ ruc: { contains: q, mode: "insensitive" } },
		{ phone: { contains: q } },
	];
	// A full cédula typed without dashes still finds the stored, dashed one.
	const idCard = normalizeIdCard(q);
	if (idCard) OR.push({ idCard });
	return { OR };
}

@Injectable()
export class CustomersService {
	constructor(private readonly prisma: PrismaService) {}

	async findAll(
		filters: CustomerFilters,
	): Promise<PaginatedResult<CustomerEntity>> {
		const page = filters.page ?? 1;
		const limit = filters.limit ?? 10;
		const status = filters.status ?? "true";

		const where: Prisma.CustomerWhereInput = {
			...searchWhere(filters.search),
			...(filters.type ? { type: filters.type } : {}),
			...(status !== "ALL" ? { isActive: status === "true" } : {}),
		};

		const [data, total] = await Promise.all([
			this.prisma.customer.findMany({
				where,
				skip: (page - 1) * limit,
				take: limit,
				orderBy: { name: "asc" },
			}),
			this.prisma.customer.count({ where }),
		]);

		return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
	}

	/** Lightweight lookup for the customer picker in sales: active only. */
	search(q: string | undefined): Promise<CustomerEntity[]> {
		return this.prisma.customer.findMany({
			where: { ...searchWhere(q), isActive: true },
			take: SEARCH_LIMIT,
			orderBy: { name: "asc" },
		});
	}

	async findOne(id: string): Promise<CustomerEntity> {
		const customer = await this.prisma.customer.findUnique({ where: { id } });
		if (!customer) {
			throw new NotFoundException(`Cliente con id "${id}" no encontrado.`);
		}

		return customer;
	}

	async create(
		dto: CreateCustomerDto,
		actorId: string,
	): Promise<CustomerEntity> {
		const identity = resolveIdentity(
			dto.type,
			dto.idCard || null,
			dto.ruc || null,
		);

		const customer = await conflictOnDuplicate(dto.type, () =>
			this.prisma.customer.create({
				data: {
					type: dto.type,
					name: dto.name,
					...identity,
					phone: dto.phone,
					address: dto.address || null,
				},
			}),
		);

		await this.prisma.userAuditLog.create({
			data: {
				userId: actorId,
				actorId,
				action: "CUSTOMER_CREATED",
				details: { customerId: customer.id, name: customer.name },
			},
		});

		return customer;
	}

	async update(
		id: string,
		dto: UpdateCustomerDto,
		actorId: string,
	): Promise<CustomerEntity> {
		const existing = await this.findOne(id);
		const type = dto.type ?? existing.type;
		const identity = resolveIdentity(
			type,
			dto.idCard === undefined ? existing.idCard : dto.idCard || null,
			dto.ruc === undefined ? existing.ruc : dto.ruc || null,
		);

		const updated = await conflictOnDuplicate(type, () =>
			this.prisma.customer.update({
				where: { id },
				data: {
					type,
					name: dto.name,
					...identity,
					phone: dto.phone,
					address: dto.address === undefined ? undefined : dto.address || null,
				},
			}),
		);

		await this.prisma.userAuditLog.create({
			data: {
				userId: actorId,
				actorId,
				action: "CUSTOMER_UPDATED",
				details: { customerId: id },
			},
		});

		return updated;
	}

	async deactivate(id: string, actorId: string): Promise<CustomerEntity> {
		const existing = await this.findOne(id);
		if (!existing.isActive) {
			throw new BadRequestException("El cliente ya está inactivo.");
		}

		const updated = await this.prisma.customer.update({
			where: { id },
			data: { isActive: false },
		});

		await this.prisma.userAuditLog.create({
			data: {
				userId: actorId,
				actorId,
				action: "CUSTOMER_DEACTIVATED",
				details: { customerId: id },
			},
		});

		return updated;
	}

	async reactivate(id: string, actorId: string): Promise<CustomerEntity> {
		const existing = await this.findOne(id);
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
				action: "CUSTOMER_REACTIVATED",
				details: { customerId: id },
			},
		});

		return updated;
	}
}
