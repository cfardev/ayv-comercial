import { describe, expect, it } from "vitest";
import { Prisma } from "../../../generated/prisma/client.js";
import { computeFifoRoi, type FifoSaleLine } from "./fifo-roi.js";

type TestEntry = ReturnType<typeof entry>;

/** Results by entry id (the function answers in input order). */
function roiOf(entries: TestEntry[], saleLines: FifoSaleLine[]) {
	const results = computeFifoRoi(entries, saleLines);
	return new Map(entries.map((e, i) => [e.id, results[i]]));
}

const D = (value: string | number) => new Prisma.Decimal(value);

/** 12:00 Nicaragua time on that day, as the entry form stores it. */
const localNoon = (day: string) => new Date(`${day}T12:00:00-06:00`);

function entry(
	id: string,
	day: string,
	lines: [productId: string, quantity: number, unitCost: number][],
) {
	return {
		id,
		entryDate: localNoon(day),
		lines: lines.map(([productId, quantity, unitCost]) => ({
			productId,
			quantity,
			unitCost: D(unitCost),
		})),
	};
}

function sale(
	productId: string,
	quantity: number,
	unitPrice: number,
	soldAt: Date,
	unitDiscount = 0,
): FifoSaleLine {
	return {
		productId,
		quantity,
		unitPrice: D(unitPrice),
		unitDiscount: D(unitDiscount),
		soldAt,
	};
}

function summary(roi: ReturnType<typeof roiOf>, id: string) {
	const r = roi.get(id);
	if (!r) throw new Error(`no result for ${id}`);
	return {
		invested: r.invested.toFixed(2),
		recovered: r.recovered.toFixed(2),
		recoveredPercent: r.recoveredPercent.toFixed(2),
		recoveredAt: r.recoveredAt?.toISOString() ?? null,
		daysToRecover: r.daysToRecover,
	};
}

describe("computeFifoRoi (BR-RPT-03)", () => {
	it("BR-RPT-03: an entry recovered exactly reports the date and days of the sale that reached the cost", () => {
		const soldAt = localNoon("2026-03-11");
		const roi = roiOf(
			[entry("e1", "2026-03-01", [["fridge", 10, 100]])],
			[
				sale("fridge", 2, 200, localNoon("2026-03-05")),
				sale("fridge", 3, 200, soldAt),
				sale("fridge", 1, 200, localNoon("2026-03-20")),
			],
		);

		expect(summary(roi, "e1")).toEqual({
			invested: "1000.00",
			recovered: "1200.00",
			recoveredPercent: "120.00",
			recoveredAt: soldAt.toISOString(),
			daysToRecover: 10,
		});
	});

	it("BR-RPT-03: a sale that crosses from one entry to the next splits its units in entryDate order", () => {
		const roi = roiOf(
			// Given out of order: FIFO follows entryDate, not input order.
			[
				entry("e2", "2026-03-02", [["fridge", 5, 120]]),
				entry("e1", "2026-03-01", [["fridge", 5, 100]]),
			],
			[
				sale("fridge", 3, 200, localNoon("2026-03-03")),
				// 2 units close e1, 2 units start e2.
				sale("fridge", 4, 200, localNoon("2026-03-06")),
				sale("fridge", 2, 150, localNoon("2026-03-10")),
			],
		);

		expect(summary(roi, "e1")).toEqual({
			invested: "500.00",
			recovered: "1000.00",
			recoveredPercent: "200.00",
			recoveredAt: localNoon("2026-03-03").toISOString(),
			daysToRecover: 2,
		});
		expect(summary(roi, "e2")).toEqual({
			invested: "600.00",
			recovered: "700.00",
			recoveredPercent: "116.67",
			recoveredAt: localNoon("2026-03-10").toISOString(),
			daysToRecover: 8,
		});
	});

	it('BR-RPT-03: an entry not yet recovered reports the partial % and no date ("No recuperado")', () => {
		const roi = roiOf(
			[entry("e1", "2026-03-01", [["fridge", 10, 100]])],
			[sale("fridge", 2, 150, localNoon("2026-03-04"))],
		);

		expect(summary(roi, "e1")).toEqual({
			invested: "1000.00",
			recovered: "300.00",
			recoveredPercent: "30.00",
			recoveredAt: null,
			daysToRecover: null,
		});
	});

	it("BR-RPT-03: a discounted sale attributes the net price (unitPrice − unitDiscount)", () => {
		const roi = roiOf(
			[entry("e1", "2026-03-01", [["fridge", 2, 100]])],
			// Gross 250 would recover the 200 invested; net 190 does not.
			[sale("fridge", 1, 250, localNoon("2026-03-02"), 60)],
		);

		expect(summary(roi, "e1")).toMatchObject({
			recovered: "190.00",
			recoveredPercent: "95.00",
			recoveredAt: null,
		});
	});

	it("BR-RPT-03: an entry with several products recovers at the sale that crosses the combined cost", () => {
		const roi = roiOf(
			[
				entry("e1", "2026-03-01", [
					["fridge", 1, 300],
					["blender", 2, 50],
				]),
			],
			[
				sale("fridge", 1, 320, localNoon("2026-03-02")),
				sale("blender", 1, 80, localNoon("2026-03-05")),
			],
		);

		expect(summary(roi, "e1")).toMatchObject({
			invested: "400.00",
			recovered: "400.00",
			recoveredAt: localNoon("2026-03-05").toISOString(),
			daysToRecover: 4,
		});
	});

	it("BR-RPT-03: sales of one product never consume another product's entry, in any warehouse", () => {
		const roi = roiOf(
			[
				entry("fridges", "2026-03-01", [["fridge", 1, 100]]),
				entry("blenders", "2026-03-01", [["blender", 1, 100]]),
			],
			[sale("blender", 1, 500, localNoon("2026-03-02"))],
		);

		expect(summary(roi, "fridges").recovered).toBe("0.00");
		expect(summary(roi, "blenders").recovered).toBe("500.00");
	});

	it("D-16: days count Nicaragua calendar days, not UTC days", () => {
		// 21:00 on March 10 in Managua is already March 11 in UTC.
		const soldAt = new Date("2026-03-10T21:00:00-06:00");
		const roi = roiOf(
			[entry("e1", "2026-03-01", [["fridge", 1, 100]])],
			[sale("fridge", 1, 100, soldAt)],
		);

		expect(summary(roi, "e1").daysToRecover).toBe(9);
	});

	it("BR-RPT-03: units sold beyond every entry are not attributed", () => {
		const roi = roiOf(
			[entry("e1", "2026-03-01", [["fridge", 1, 100]])],
			[sale("fridge", 3, 100, localNoon("2026-03-02"))],
		);

		expect(summary(roi, "e1").recovered).toBe("100.00");
	});

	it("BR-RPT-03: an entry that cost nothing counts as recovered on its own date", () => {
		const roi = roiOf([entry("e1", "2026-03-01", [["fridge", 1, 0]])], []);

		expect(summary(roi, "e1")).toEqual({
			invested: "0.00",
			recovered: "0.00",
			recoveredPercent: "100.00",
			recoveredAt: localNoon("2026-03-01").toISOString(),
			daysToRecover: 0,
		});
	});
});
