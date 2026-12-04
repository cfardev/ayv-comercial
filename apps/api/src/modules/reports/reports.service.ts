import { Injectable } from "@nestjs/common";
import { Prisma, SaleStatus } from "../../../generated/prisma/client.js";
import { PrismaService } from "../../common/prisma/prisma.service.js";
import { businessDayRange } from "../../common/utils/business-day.js";
import type {
	ProductMovementQueryDto,
	ReportPeriodDto,
	RoiByEntryQueryDto,
} from "./dto/report-query.dto.js";
import type {
	ProductMovementRow,
	ReportResult,
	RoiByEntryRow,
	SalesBySellerRow,
} from "./entities/report.entity.js";
import { computeFifoRoi } from "./fifo-roi.js";

/** Reports count only the sales that took stock out, dated by `confirmedAt`. */
const COUNTED_SALE_STATUSES = [SaleStatus.CONFIRMED, SaleStatus.INVOICED];

const DEFAULT_LIMIT = 20;
const ZERO = new Prisma.Decimal(0);

const money = (value: Prisma.Decimal | null) => (value ?? ZERO).toFixed(2);

/** Both bounds exist: the DTO requires `from` and `to`. */
function period({ from, to }: ReportPeriodDto) {
	return businessDayRange(from, to) as { gte: Date; lte: Date };
}

function countedSales(query: ReportPeriodDto): Prisma.SaleWhereInput {
	return {
		status: { in: COUNTED_SALE_STATUSES },
		confirmedAt: period(query),
	};
}

@Injectable()
export class ReportsService {
	constructor(private readonly prisma: PrismaService) {}

	/** BR-RPT-01: units sold per product in the period; "bottom" also lists active products that sold nothing. */
	async productMovement(
		query: ProductMovementQueryDto,
	): Promise<ReportResult<ProductMovementRow>> {
		const order = query.order ?? "top";
		const sold = await this.prisma.saleItem.groupBy({
			by: ["productId"],
			where: { sale: countedSales(query) },
			_sum: { quantity: true, subtotal: true },
		});
		const sums = new Map(sold.map((row) => [row.productId, row._sum]));
		const soldIds = [...sums.keys()];

		const products = await this.prisma.product.findMany({
			where:
				order === "top"
					? { id: { in: soldIds } }
					: { OR: [{ status: true }, { id: { in: soldIds } }] },
			select: {
				id: true,
				barcode: true,
				name: true,
				brand: { select: { name: true } },
			},
		});

		const direction = order === "top" ? -1 : 1;
		const data = products
			.map((product) => ({
				productId: product.id,
				barcode: product.barcode,
				productName: product.name,
				brandName: product.brand.name,
				unitsSold: sums.get(product.id)?.quantity ?? 0,
				revenue: money(sums.get(product.id)?.subtotal ?? null),
			}))
			.sort(
				(a, b) =>
					direction * (a.unitsSold - b.unitsSold) ||
					a.productName.localeCompare(b.productName, "es"),
			);
		const limit = query.limit ?? DEFAULT_LIMIT;
		return { data: limit === "all" ? data : data.slice(0, limit) };
	}

	/** BR-RPT-02: per seller, number of sales and their subtotal, discounts and total (no tax). Highest total first. */
	async salesBySeller(
		query: ReportPeriodDto,
	): Promise<ReportResult<SalesBySellerRow>> {
		const groups = await this.prisma.sale.groupBy({
			by: ["sellerId"],
			where: countedSales(query),
			_count: { _all: true },
			_sum: { subtotal: true, discountTotal: true, total: true },
		});
		const sellers = await this.prisma.user.findMany({
			where: { id: { in: groups.map((group) => group.sellerId) } },
			select: { id: true, fullName: true },
		});
		const names = new Map(
			sellers.map((seller) => [seller.id, seller.fullName]),
		);

		const data = groups
			.sort((a, b) => (b._sum.total ?? ZERO).comparedTo(a._sum.total ?? ZERO))
			.map((group) => ({
				sellerId: group.sellerId,
				sellerName: names.get(group.sellerId) ?? "",
				salesCount: group._count._all,
				subtotal: money(group._sum.subtotal),
				discountTotal: money(group._sum.discountTotal),
				total: money(group._sum.total),
			}));
		return { data };
	}

	/**
	 * BR-RPT-03: FIFO return on each entry dated in the period. FIFO needs the
	 * earlier entries of the same products and every counted sale of them, at any date.
	 */
	async roiByEntry(
		query: RoiByEntryQueryDto,
	): Promise<ReportResult<RoiByEntryRow>> {
		const { gte, lte } = period(query);
		const productIds = query.productId
			? [query.productId]
			: (
					await this.prisma.inventoryEntryItem.findMany({
						where: { entry: { entryDate: { gte, lte } } },
						distinct: ["productId"],
						select: { productId: true },
					})
				).map((item) => item.productId);
		if (productIds.length === 0) return { data: [] };

		const ofProducts = { productId: { in: productIds } };
		const [entries, saleLines] = await Promise.all([
			this.prisma.inventoryEntry.findMany({
				// Later entries come after these in FIFO order and cannot change their result.
				where: { entryDate: { lte }, items: { some: ofProducts } },
				orderBy: [{ entryDate: "asc" }, { createdAt: "asc" }, { id: "asc" }],
				select: {
					id: true,
					entryDate: true,
					supplier: { select: { name: true } },
					items: {
						where: ofProducts,
						orderBy: { id: "asc" },
						select: {
							productId: true,
							quantity: true,
							unitCost: true,
							product: { select: { name: true } },
						},
					},
				},
			}),
			this.prisma.saleItem.findMany({
				where: {
					...ofProducts,
					sale: { status: { in: COUNTED_SALE_STATUSES } },
				},
				orderBy: [{ sale: { confirmedAt: "asc" } }, { id: "asc" }],
				select: {
					productId: true,
					quantity: true,
					unitPrice: true,
					unitDiscount: true,
					sale: { select: { confirmedAt: true } },
				},
			}),
		]);

		const roi = computeFifoRoi(
			entries.map((entry) => ({
				entryDate: entry.entryDate,
				lines: entry.items,
			})),
			saleLines.map((line) => ({
				...line,
				// Confirmed and invoiced sales always have `confirmedAt`.
				soldAt: line.sale.confirmedAt as Date,
			})),
		);

		const data = entries
			.map((entry, i) => ({ entry, roi: roi[i] }))
			.filter(({ entry }) => entry.entryDate >= gte)
			.reverse()
			.map(({ entry, roi }) => ({
				entryId: entry.id,
				entryDate: entry.entryDate,
				supplierName: entry.supplier.name,
				productNames: entry.items.map((item) => item.product.name),
				invested: money(roi.invested),
				recovered: money(roi.recovered),
				recoveredPercent: money(roi.recoveredPercent),
				recoveredAt: roi.recoveredAt,
				daysToRecover: roi.daysToRecover,
			}));
		return { data };
	}
}
