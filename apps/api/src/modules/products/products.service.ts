import {
	BadRequestException,
	ConflictException,
	Injectable,
	NotFoundException,
} from "@nestjs/common";
import { Prisma, SaleStatus } from "../../../generated/prisma/client.js";
import { PrismaService } from "../../common/prisma/prisma.service.js";
import { canViewCost, stripCost } from "../../common/utils/cost-visibility.js";
import type { CreateProductDto } from "./dto/create-product.dto.js";
import type { UpdatePricingDto } from "./dto/update-pricing.dto.js";
import type { UpdateProductDto } from "./dto/update-product.dto.js";
import type { UpdatePricingResult } from "./entities/price-history.entity.js";
import type {
	ProductDeactivationInfo,
	ProductEntity,
} from "./entities/product.entity.js";
import type {
	PaginatedResult,
	ProductFilters,
} from "./interfaces/product-filters.interface.js";

const PRODUCT_INCLUDE = {
	brand: { select: { name: true } },
	images: { orderBy: { sortOrder: "asc" } },
	stocks: { select: { warehouseId: true, quantity: true } },
} satisfies Prisma.ProductInclude;

type ProductRow = Prisma.ProductGetPayload<{ include: typeof PRODUCT_INCLUDE }>;

interface WarehouseRef {
	id: string;
	name: string;
}

const DUPLICATE_BARCODE_MESSAGE =
	"Ya existe un producto con ese código de barras";

/** Money goes out as a string with 2 decimals (04-conventions). */
function money(value: Prisma.Decimal): string {
	return value.toFixed(2);
}

@Injectable()
export class ProductsService {
	constructor(private readonly prisma: PrismaService) {}

	private listWarehouses(): Promise<WarehouseRef[]> {
		return this.prisma.warehouse.findMany({
			select: { id: true, name: true },
			orderBy: { name: "asc" },
		});
	}

	/** Builds the API view of a product; drops `cost` unless the role has `products:view-cost`. */
	private present(
		row: ProductRow,
		warehouses: WarehouseRef[],
		role: string | undefined,
	): ProductEntity {
		const quantityByWarehouse = new Map(
			row.stocks.map((s) => [s.warehouseId, s.quantity]),
		);
		const stocks = warehouses.map((w) => ({
			warehouseId: w.id,
			warehouseName: w.name,
			quantity: quantityByWarehouse.get(w.id) ?? 0,
		}));
		const entity: ProductEntity = {
			id: row.id,
			barcode: row.barcode,
			name: row.name,
			features: row.features,
			cost: money(row.cost),
			price: money(row.price),
			status: row.status,
			brandId: row.brandId,
			brandName: row.brand.name,
			warrantyMonths: row.warrantyMonths,
			lowStockThreshold: row.lowStockThreshold,
			stocks,
			stockTotal: stocks.reduce((sum, s) => sum + s.quantity, 0),
			images: row.images.map((img) => ({
				id: img.id,
				url: img.url,
				fileKey: img.fileKey,
				sortOrder: img.sortOrder,
				createdAt: img.createdAt,
			})),
			createdAt: row.createdAt,
			updatedAt: row.updatedAt,
		};
		return canViewCost(role) ? entity : stripCost(entity);
	}

	private async ensureBrandByName(
		tx: Prisma.TransactionClient,
		rawName: string,
	): Promise<string> {
		const name = rawName.trim();
		if (name.length === 0) {
			throw new BadRequestException("El nombre de la marca es obligatorio.");
		}

		const existing = await tx.brand.findFirst({
			where: { name },
		});
		if (existing) {
			if (!existing.status) {
				throw new BadRequestException(
					`Ya existe una marca inactiva con el nombre "${name}". Reactívala desde la gestión de marcas o usa otro nombre.`,
				);
			}
			return existing.id;
		}

		try {
			const created = await tx.brand.create({
				data: {
					name,
					status: true,
					logoUrl: null,
				},
			});
			return created.id;
		} catch (err: unknown) {
			const code =
				typeof err === "object" && err !== null && "code" in err
					? (err as { code?: string }).code
					: undefined;
			if (code === "P2002") {
				const again = await tx.brand.findFirst({ where: { name } });
				if (again) return again.id;
			}
			throw err;
		}
	}

	private async resolveExistingBrandId(
		tx: Prisma.TransactionClient,
		brandId: string | undefined,
	): Promise<string> {
		if (!brandId) {
			throw new BadRequestException("Debes seleccionar una marca existente.");
		}

		const b = await tx.brand.findUnique({ where: { id: brandId } });
		if (!b) {
			throw new NotFoundException(`Marca con id "${brandId}" no encontrada.`);
		}
		if (!b.status) {
			throw new BadRequestException(
				"La marca seleccionada está inactiva. Elige una marca activa o crea una nueva.",
			);
		}
		return b.id;
	}

	private async assertBarcodeUnique(
		barcode: string,
		excludeId?: string,
	): Promise<void> {
		const existing = await this.prisma.product.findFirst({
			where: {
				barcode: { equals: barcode },
				...(excludeId ? { id: { not: excludeId } } : {}),
			},
		});
		if (existing) {
			throw new ConflictException(DUPLICATE_BARCODE_MESSAGE);
		}
	}

	private async findStatus(id: string): Promise<{ status: boolean }> {
		const existing = await this.prisma.product.findUnique({
			where: { id },
			select: { status: true },
		});
		if (!existing) {
			throw new NotFoundException(`Producto con id "${id}" no encontrado.`);
		}
		return existing;
	}

	async findAll(
		filters: ProductFilters,
		role: string | undefined,
	): Promise<PaginatedResult<ProductEntity>> {
		const page = Math.max(1, filters.page ?? 1);
		const limit = Math.min(100, Math.max(1, filters.limit ?? 10));
		const skip = (page - 1) * limit;

		const where: Prisma.ProductWhereInput = {};

		if (filters.search) {
			const contains = {
				contains: filters.search,
				mode: "insensitive",
			} as const;
			where.OR = [
				{ name: contains },
				{ barcode: contains },
				{ brand: { name: contains } },
			];
		}

		const status = filters.status ?? "true";
		if (status !== "ALL") {
			where.status = status === "true";
		}

		if (filters.brandId) {
			where.brandId = filters.brandId;
		}

		if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
			const priceFilter: Prisma.DecimalFilter<"Product"> = {};
			if (filters.minPrice !== undefined) {
				priceFilter.gte = new Prisma.Decimal(filters.minPrice);
			}
			if (filters.maxPrice !== undefined) {
				priceFilter.lte = new Prisma.Decimal(filters.maxPrice);
			}
			where.price = priceFilter;
		}

		const [rows, total, warehouses] = await Promise.all([
			this.prisma.product.findMany({
				where,
				skip,
				take: limit,
				orderBy: { name: "asc" },
				include: PRODUCT_INCLUDE,
			}),
			this.prisma.product.count({ where }),
			this.listWarehouses(),
		]);

		return {
			data: rows.map((r) => this.present(r, warehouses, role)),
			total,
			page,
			limit,
			totalPages: Math.ceil(total / limit),
		};
	}

	async findOne(id: string, role: string | undefined): Promise<ProductEntity> {
		const [row, warehouses] = await Promise.all([
			this.prisma.product.findUnique({
				where: { id },
				include: PRODUCT_INCLUDE,
			}),
			this.listWarehouses(),
		]);
		if (!row) {
			throw new NotFoundException(`Producto con id "${id}" no encontrado.`);
		}
		return this.present(row, warehouses, role);
	}

	/** `price < cost` is allowed: the form only warns about it. */
	async create(
		dto: CreateProductDto,
		actorId: string,
		role: string | undefined,
	): Promise<ProductEntity> {
		await this.assertBarcodeUnique(dto.barcode);

		const product = await this.prisma.$transaction(async (tx) => {
			const resolvedBrandId =
				dto.brandMode === "existing"
					? await this.resolveExistingBrandId(tx, dto.brandId)
					: await this.ensureBrandByName(tx, dto.newBrandName ?? "");
			const warehouses = await tx.warehouse.findMany({ select: { id: true } });

			return tx.product.create({
				data: {
					barcode: dto.barcode,
					name: dto.name,
					features: dto.features ?? null,
					cost: new Prisma.Decimal(dto.cost),
					price: new Prisma.Decimal(dto.price),
					warrantyMonths: dto.warrantyMonths ?? 0,
					status: true,
					brandId: resolvedBrandId,
					images: {
						create: dto.images.map((img, index) => ({
							url: img.url,
							fileKey: img.fileKey ?? null,
							sortOrder: img.sortOrder ?? index,
						})),
					},
					// BR-INV-06: a new product starts with 0 units in every warehouse.
					stocks: {
						create: warehouses.map((w) => ({ warehouseId: w.id, quantity: 0 })),
					},
				},
				select: { id: true, name: true, barcode: true },
			});
		});

		await this.prisma.userAuditLog.create({
			data: {
				userId: actorId,
				actorId,
				action: "PRODUCT_CREATED",
				details: {
					productId: product.id,
					name: product.name,
					barcode: product.barcode,
				},
			},
		});

		return this.findOne(product.id, role);
	}

	async update(
		id: string,
		dto: UpdateProductDto,
		actorId: string,
		role: string | undefined,
	): Promise<ProductEntity> {
		const existing = await this.prisma.product.findUnique({
			where: { id },
			select: { barcode: true },
		});
		if (!existing) {
			throw new NotFoundException(`Producto con id "${id}" no encontrado.`);
		}

		if (dto.barcode !== undefined && dto.barcode !== existing.barcode) {
			await this.assertBarcodeUnique(dto.barcode, id);
		}

		if (dto.images !== undefined && dto.images.length === 0) {
			throw new BadRequestException(
				"El producto debe tener al menos una imagen.",
			);
		}

		await this.prisma.$transaction(async (tx) => {
			if (dto.images !== undefined) {
				await tx.productImage.deleteMany({ where: { productId: id } });
				await tx.productImage.createMany({
					data: dto.images.map((img, index) => ({
						productId: id,
						url: img.url,
						fileKey: img.fileKey ?? null,
						sortOrder: img.sortOrder ?? index,
					})),
				});
			}

			let brandPatch: { brandId: string } | Record<string, never> = {};
			if (dto.brandMode !== undefined) {
				const resolvedBrandId =
					dto.brandMode === "existing"
						? await this.resolveExistingBrandId(tx, dto.brandId)
						: await this.ensureBrandByName(tx, dto.newBrandName ?? "");
				brandPatch = { brandId: resolvedBrandId };
			}

			await tx.product.update({
				where: { id },
				data: {
					...(dto.barcode !== undefined ? { barcode: dto.barcode } : {}),
					...(dto.name !== undefined ? { name: dto.name } : {}),
					...(dto.features !== undefined ? { features: dto.features } : {}),
					...(dto.warrantyMonths !== undefined
						? { warrantyMonths: dto.warrantyMonths }
						: {}),
					...brandPatch,
				},
			});
		});

		await this.prisma.userAuditLog.create({
			data: {
				userId: actorId,
				actorId,
				action: "PRODUCT_UPDATED",
				details: {
					productId: id,
					patch: {
						name: dto.name,
						barcode: dto.barcode,
					},
				},
			},
		});

		return this.findOne(id, role);
	}

	/** Facts to warn about before deactivating; deactivation itself is not blocked. */
	async getDeactivationInfo(id: string): Promise<ProductDeactivationInfo> {
		const existing = await this.prisma.product.findUnique({
			where: { id },
			select: { name: true, status: true },
		});
		if (!existing) {
			throw new NotFoundException(`Producto con id "${id}" no encontrado.`);
		}
		if (!existing.status) {
			throw new BadRequestException("El producto ya está inactivo.");
		}

		const [stock, pendingSalesCount] = await Promise.all([
			this.prisma.stock.aggregate({
				where: { productId: id },
				_sum: { quantity: true },
			}),
			this.prisma.sale.count({
				where: {
					status: {
						in: [SaleStatus.IN_PROGRESS, SaleStatus.PENDING_AUTHORIZATION],
					},
					items: { some: { productId: id } },
				},
			}),
		]);

		return {
			productName: existing.name,
			stockTotal: stock._sum.quantity ?? 0,
			pendingSalesCount,
		};
	}

	async deactivate(
		id: string,
		actorId: string,
		role: string | undefined,
	): Promise<ProductEntity> {
		const existing = await this.findStatus(id);
		if (!existing.status) {
			throw new BadRequestException("El producto ya está inactivo.");
		}

		await this.prisma.product.update({
			where: { id },
			data: { status: false },
		});

		await this.prisma.userAuditLog.create({
			data: {
				userId: actorId,
				actorId,
				action: "PRODUCT_DEACTIVATED",
				details: { productId: id },
			},
		});

		return this.findOne(id, role);
	}

	async reactivate(
		id: string,
		actorId: string,
		role: string | undefined,
	): Promise<ProductEntity> {
		const existing = await this.findStatus(id);
		if (existing.status) {
			throw new BadRequestException("El producto ya está activo.");
		}

		await this.prisma.product.update({
			where: { id },
			data: { status: true },
		});

		await this.prisma.userAuditLog.create({
			data: {
				userId: actorId,
				actorId,
				action: "PRODUCT_REACTIVATED",
				details: { productId: id },
			},
		});

		return this.findOne(id, role);
	}

	/** Only ADMIN (`products:threshold`, BR-ALR-02); alerts read it at query time. */
	async updateThreshold(
		id: string,
		lowStockThreshold: number,
		role: string | undefined,
	): Promise<ProductEntity> {
		await this.findStatus(id);
		await this.prisma.product.update({
			where: { id },
			data: { lowStockThreshold },
		});
		return this.findOne(id, role);
	}

	/** Changes price and/or cost and records the change in `PriceHistory`. */
	async updatePricing(
		id: string,
		dto: UpdatePricingDto,
		actorId: string,
	): Promise<UpdatePricingResult> {
		const product = await this.prisma.product.findUnique({ where: { id } });
		if (!product) {
			throw new NotFoundException(`Producto con id "${id}" no encontrado.`);
		}
		if (!product.status) {
			throw new BadRequestException(
				"No se puede modificar el precio de un producto inactivo. Reactívalo primero.",
			);
		}

		const prevCost = product.cost;
		const prevPrice = product.price;
		const newCost =
			dto.cost !== undefined ? new Prisma.Decimal(dto.cost) : prevCost;
		const newPrice =
			dto.salePrice !== undefined
				? new Prisma.Decimal(dto.salePrice)
				: prevPrice;

		if (newCost.equals(prevCost) && newPrice.equals(prevPrice)) {
			throw new BadRequestException(
				"Indica un precio o un costo distinto al actual.",
			);
		}

		const negativeMargin = newPrice.lessThan(newCost);
		if (negativeMargin && !dto.forceNegativeMargin) {
			throw new BadRequestException({
				message:
					"El precio de venta es menor que el costo (margen negativo). Confirma con forceNegativeMargin: true para continuar.",
				warning: "NEGATIVE_MARGIN",
			});
		}

		// Percentage for display only; money itself stays in Decimal.
		const variationPercent = prevPrice.greaterThan(0)
			? newPrice.minus(prevPrice).abs().div(prevPrice).times(100).toNumber()
			: 0;
		const largeVariation = variationPercent > 50;
		if (largeVariation && !dto.forceLargeVariation) {
			throw new BadRequestException({
				message: `La variación de precio es de ${variationPercent.toFixed(2)}% (supera el 50%). Confirma con forceLargeVariation: true para continuar.`,
				warning: "LARGE_VARIATION",
				variationPercent: variationPercent.toFixed(2),
			});
		}

		const [updatedProduct, history] = await this.prisma.$transaction(
			async (tx) => {
				const updated = await tx.product.update({
					where: { id },
					data: { cost: newCost, price: newPrice },
					select: { id: true, cost: true, price: true },
				});

				const ph = await tx.priceHistory.create({
					data: {
						productId: id,
						previousCost: prevCost,
						newCost,
						previousSalePrice: prevPrice,
						newSalePrice: newPrice,
						justification: dto.justification ?? null,
						changedBy: actorId,
					},
				});

				return [updated, ph] as const;
			},
		);

		return {
			product: {
				id: updatedProduct.id,
				cost: money(updatedProduct.cost),
				price: money(updatedProduct.price),
			},
			priceHistory: {
				id: history.id,
				productId: history.productId,
				previousCost: money(history.previousCost),
				newCost: money(history.newCost),
				previousSalePrice: money(history.previousSalePrice),
				newSalePrice: money(history.newSalePrice),
				justification: history.justification,
				changedBy: history.changedBy,
				createdAt: history.createdAt,
			},
			warnings: {
				negativeMargin,
				largeVariation,
				variationPercent,
			},
		};
	}
}
