import type { AuthorizationReason } from "../types/api.js";

// Copy of the API's pure rules (apps/api/src/modules/sales/sale-rules.ts), in integer
// cents instead of Prisma.Decimal. Keep both in step; sale-rules.test.ts mirrors its cases.

/** BR-SAL-02 / S-01: the most a seller may discount per unit without authorization. */
export const SELLER_DISCOUNT_LIMIT_CENTS = 10_000;

/** D-06: from this many units, a product with any discount needs authorization. */
export const WHOLESALE_QUANTITY = 3;

/** D-04: estimated VAT shown in the UI; the invoice computes the real one. */
export const TAX_RATE_PERCENT = 15;

export interface RuleLine {
	productId: string;
	quantity: number;
	unitDiscountCents: number;
}

export interface PricedLine {
	quantity: number;
	unitPriceCents: number;
	unitDiscountCents: number;
}

/** "450.50" → 45050. Money comes with at most 2 decimals; anything unparseable counts as 0. */
export function toCents(value: string | number): number {
	const n = Number(value);
	return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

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
		if (line.unitDiscountCents > SELLER_DISCOUNT_LIMIT_CENTS) {
			return "DISCOUNT_OVER_LIMIT";
		}
		const productUnits = unitsByProduct.get(line.productId) ?? 0;
		if (productUnits >= WHOLESALE_QUANTITY && line.unitDiscountCents > 0) {
			return "WHOLESALE_DISCOUNT";
		}
		return null;
	});
}

/** BR-SAL-03: a sale needs authorization when any of its lines does. */
export function requiresAuthorization(lines: RuleLine[]): boolean {
	return authorizationReasons(lines).some((reason) => reason !== null);
}

/** BR-SAL-04: estimated VAT of a total in cents, rounded half-up. */
export function estimatedTax(totalCents: number): number {
	return Math.round((totalCents * TAX_RATE_PERCENT) / 100);
}

/**
 * BR-SAL-04, in cents: integer cents times whole units are exact, so only the
 * estimated VAT rounds.
 */
export function saleTotals(lines: PricedLine[]) {
	const subtotal = lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
	const discountTotal = lines.reduce(
		(s, l) => s + l.quantity * l.unitDiscountCents,
		0,
	);
	return {
		lineSubtotals: lines.map(
			(l) => l.quantity * (l.unitPriceCents - l.unitDiscountCents),
		),
		subtotal,
		discountTotal,
		total: subtotal - discountTotal,
	};
}
