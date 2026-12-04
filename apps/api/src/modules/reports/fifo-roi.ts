import { Prisma } from "../../../generated/prisma/client.js";

export interface FifoEntry {
	entryDate: Date;
	lines: { productId: string; quantity: number; unitCost: Prisma.Decimal }[];
}

export interface FifoSaleLine {
	productId: string;
	quantity: number;
	unitPrice: Prisma.Decimal;
	unitDiscount: Prisma.Decimal;
	/** `Sale.confirmedAt`. */
	soldAt: Date;
}

export interface FifoRoi {
	invested: Prisma.Decimal;
	recovered: Prisma.Decimal;
	recoveredPercent: Prisma.Decimal;
	/** Date of the sale that took `recovered` to `invested`; `null` = not recovered. */
	recoveredAt: Date | null;
	daysToRecover: number | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** D-16: whole calendar days between two instants, counted in Nicaragua time. */
function businessDaysBetween(from: Date, to: Date): number {
	const localDay = (d: Date) =>
		Date.parse(d.toLocaleDateString("en-CA", { timeZone: "America/Managua" }));
	return Math.round((localDay(to) - localDay(from)) / DAY_MS);
}

/**
 * BR-RPT-03: per product, sold units consume entry lines in `entryDate` order
 * (any warehouse). Each consumed unit attributes `unitPrice − unitDiscount` of
 * the sale line that consumed it to the entry. Results follow the order of `entries`.
 */
export function computeFifoRoi(
	entries: FifoEntry[],
	saleLines: FifoSaleLine[],
): FifoRoi[] {
	const states = entries.map((entry) => {
		const invested = entry.lines.reduce(
			(sum, line) => sum.plus(line.unitCost.times(line.quantity)),
			new Prisma.Decimal(0),
		);
		return {
			entry,
			invested,
			recovered: new Prisma.Decimal(0),
			// Nothing invested: recovered from the start.
			recoveredAt: invested.isZero() ? entry.entryDate : null,
		};
	});

	const queues = new Map<
		string,
		{ state: (typeof states)[number]; left: number }[]
	>();
	const byEntryDate = [...states].sort(
		(a, b) => a.entry.entryDate.getTime() - b.entry.entryDate.getTime(),
	);
	for (const state of byEntryDate) {
		for (const line of state.entry.lines) {
			const queue = queues.get(line.productId) ?? [];
			queue.push({ state, left: line.quantity });
			queues.set(line.productId, queue);
		}
	}

	// Sales run in time order, so each entry sees its attributions in time order.
	const bySoldAt = [...saleLines].sort(
		(a, b) => a.soldAt.getTime() - b.soldAt.getTime(),
	);
	for (const sale of bySoldAt) {
		const queue = queues.get(sale.productId) ?? [];
		const netUnitPrice = sale.unitPrice.minus(sale.unitDiscount);
		let remaining = sale.quantity;
		while (remaining > 0 && queue.length > 0) {
			const head = queue[0];
			const units = Math.min(remaining, head.left);
			const { state } = head;
			state.recovered = state.recovered.plus(netUnitPrice.times(units));
			if (
				!state.recoveredAt &&
				state.recovered.greaterThanOrEqualTo(state.invested)
			) {
				state.recoveredAt = sale.soldAt;
			}
			head.left -= units;
			remaining -= units;
			if (head.left === 0) queue.shift();
		}
	}

	return states.map(({ entry, invested, recovered, recoveredAt }) => ({
		invested,
		recovered,
		recoveredPercent: invested.isZero()
			? new Prisma.Decimal(100)
			: recovered.dividedBy(invested).times(100),
		recoveredAt,
		daysToRecover: recoveredAt
			? businessDaysBetween(entry.entryDate, recoveredAt)
			: null,
	}));
}
