import { Prisma } from "../../../generated/prisma/client.js";

/** BR-SAL-02 / S-01: the most a seller may discount per unit without authorization. */
export const SELLER_DISCOUNT_LIMIT = new Prisma.Decimal(100);

/** D-06: from this many units, a line with any discount needs authorization. */
export const WHOLESALE_QUANTITY = 3;

export type AuthorizationReason = "DISCOUNT_OVER_LIMIT" | "WHOLESALE_DISCOUNT";

export interface PricedLine {
	quantity: number;
	unitPrice: Prisma.Decimal;
	unitDiscount: Prisma.Decimal;
}

type RuleLine = Pick<PricedLine, "quantity" | "unitDiscount"> & {
	productId: string;
};

/**
 * BR-SAL-03: why each line needs an administrator's authorization, or `null`.
 * D-15: the wholesale threshold counts the units of the same product across all lines.
 */
export function authorizationReasons(
	lines: RuleLine[],
): (AuthorizationReason | null)[] {
	const unitsByProduct = new Map<string, number>();
	for (const line of lines) {
		unitsByProduct.set(
			line.productId,
			(unitsByProduct.get(line.productId) ?? 0) + line.quantity,
		);
	}
	return lines.map((line) => {
		if (line.unitDiscount.greaterThan(SELLER_DISCOUNT_LIMIT)) {
			return "DISCOUNT_OVER_LIMIT";
		}
		const productUnits = unitsByProduct.get(line.productId) ?? 0;
		if (
			productUnits >= WHOLESALE_QUANTITY &&
			line.unitDiscount.greaterThan(0)
		) {
			return "WHOLESALE_DISCOUNT";
		}
		return null;
	});
}

/** BR-SAL-03: a sale needs authorization when any of its lines does. */
export function requiresAuthorization(lines: RuleLine[]): boolean {
	return authorizationReasons(lines).some((reason) => reason !== null);
}

function round(value: Prisma.Decimal): Prisma.Decimal {
	return value.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

/** BR-SAL-04: line subtotals and sale totals, 2 decimals half-up, without tax. */
export function saleTotals(lines: PricedLine[]) {
	const zero = new Prisma.Decimal(0);
	const subtotal = round(
		lines.reduce((sum, l) => sum.plus(l.unitPrice.times(l.quantity)), zero),
	);
	const discountTotal = round(
		lines.reduce((sum, l) => sum.plus(l.unitDiscount.times(l.quantity)), zero),
	);
	return {
		lineSubtotals: lines.map((l) =>
			round(l.unitPrice.minus(l.unitDiscount).times(l.quantity)),
		),
		subtotal,
		discountTotal,
		total: subtotal.minus(discountTotal),
	};
}
