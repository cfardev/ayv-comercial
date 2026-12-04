import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "../../../generated/prisma/client.js";
import { PrismaService } from "../../common/prisma/prisma.service.js";
import type { StockEntity, WarehouseEntity } from "./entities/stock.entity.js";
import type {
	PaginatedResult,
	StockFilters,
	StockStatus,
} from "./interfaces/stock-filters.interface.js";

const STOCK_INCLUDE = {
	brand: { select: { name: true } },
	stocks: { select: { warehouseId: true, quantity: true } },
} satisfies Prisma.ProductInclude;

type StockProductRow = Prisma.ProductGetPayload<{
	include: typeof STOCK_INCLUDE;
}>;

/**
 * OUT at 0; LOW when 0 < quantity ≤ threshold (threshold > 0, BR-ALR-01); otherwise AVAILABLE.
 * `STATUS_SQL` below is the same rule for filtering; keep both in step.
 */
export function stockStatus(quantity: number, threshold: number): StockStatus {
	if (quantity <= 0) return "OUT";
	if (quantity <= threshold) return "LOW";
	return "AVAILABLE";
}

const STATUS_SQL = Prisma.sql`CASE
	WHEN COALESCE(s.quantity, 0) <= 0 THEN 'OUT'
	WHEN COALESCE(s.quantity, 0) <= p.low_stock_threshold THEN 'LOW'
	ELSE 'AVAILABLE'
END`;

@Injectable()
export class InventoryStockService {
	constructor(private readonly prisma: PrismaService) {}

	listWarehouses(): Promise<WarehouseEntity[]> {
		return this.prisma.warehouse.findMany({
			select: { id: true, name: true, location: true },
			orderBy: { name: "asc" },
		});
	}

	private present(
		row: StockProductRow,
		warehouses: WarehouseEntity[],
	): StockEntity {
		const quantityByWarehouse = new Map(
			row.stocks.map((s) => [s.warehouseId, s.quantity]),
		);
		const stocks = warehouses.map((w) => {
			const quantity = quantityByWarehouse.get(w.id) ?? 0;
			return {
				warehouseId: w.id,
				warehouseName: w.name,
				quantity,
				status: stockStatus(quantity, row.lowStockThreshold),
			};
		});
		return {
			id: row.id,
			barcode: row.barcode,
			name: row.name,
			brandName: row.brand.name,
			price: row.price.toFixed(2),
			warrantyMonths: row.warrantyMonths,
			stocks,
			stockTotal: stocks.reduce((sum, s) => sum + s.quantity, 0),
		};
	}

	/** WHERE for active products matching the filters; aliases `p` (products) and `b` (brands). */
	private buildWhere(filters: StockFilters): Prisma.Sql {
		const conditions = [Prisma.sql`p.status = true`];

		if (filters.search) {
			const pattern = `%${filters.search}%`;
			conditions.push(
				Prisma.sql`(p.name ILIKE ${pattern} OR p.barcode ILIKE ${pattern} OR b.name ILIKE ${pattern})`,
			);
		}

		if (filters.stockStatus) {
			// Cross join with warehouses so a missing `Stock` row counts as 0.
			const warehouse = filters.warehouseId
				? Prisma.sql`w.id = ${filters.warehouseId}`
				: Prisma.sql`TRUE`;
			conditions.push(Prisma.sql`EXISTS (
				SELECT 1 FROM warehouses w
				LEFT JOIN stocks s ON s.warehouse_id = w.id AND s.product_id = p.id
				WHERE ${warehouse} AND ${STATUS_SQL} = ${filters.stockStatus.toUpperCase()}
			)`);
		}

		return Prisma.join(conditions, " AND ");
	}

	async findAll(filters: StockFilters): Promise<PaginatedResult<StockEntity>> {
		const page = Math.max(1, filters.page ?? 1);
		const limit = Math.min(100, Math.max(1, filters.limit ?? 10));
		const skip = (page - 1) * limit;
		const where = this.buildWhere(filters);

		const [pageRows, countRows, warehouses] = await Promise.all([
			this.prisma.$queryRaw<{ id: string }[]>`
				SELECT p.id FROM products p
				JOIN brands b ON b.id = p.brand_id
				WHERE ${where}
				ORDER BY p.name ASC, p.id ASC
				LIMIT ${limit} OFFSET ${skip}
			`,
			this.prisma.$queryRaw<{ total: number }[]>`
				SELECT COUNT(*)::int AS total FROM products p
				JOIN brands b ON b.id = p.brand_id
				WHERE ${where}
			`,
			this.listWarehouses(),
		]);

		const ids = pageRows.map((r) => r.id);
		const products = await this.prisma.product.findMany({
			where: { id: { in: ids } },
			include: STOCK_INCLUDE,
		});
		const byId = new Map(products.map((p) => [p.id, p]));
		const total = countRows[0]?.total ?? 0;

		return {
			data: ids
				.map((id) => byId.get(id))
				.filter((row): row is StockProductRow => row !== undefined)
				.map((row) => this.present(row, warehouses)),
			total,
			page,
			limit,
			totalPages: Math.ceil(total / limit),
		};
	}

	async findOne(productId: string): Promise<StockEntity> {
		const [row, warehouses] = await Promise.all([
			this.prisma.product.findFirst({
				where: { id: productId, status: true },
				include: STOCK_INCLUDE,
			}),
			this.listWarehouses(),
		]);
		if (!row) {
			throw new NotFoundException(
				`Producto con id "${productId}" no encontrado.`,
			);
		}
		return this.present(row, warehouses);
	}
}
