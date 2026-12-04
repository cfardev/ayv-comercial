import { describe, expect, it } from "vitest";
import { businessDayRange } from "./business-day.js";

describe("D-16: business day range in Nicaragua time", () => {
	it("D-16: a day runs from 06:00 UTC to 05:59:59.999 UTC of the next day", () => {
		const range = businessDayRange("2026-12-03", "2026-12-03");
		expect(range.gte?.toISOString()).toBe("2026-12-03T06:00:00.000Z");
		expect(range.lte?.toISOString()).toBe("2026-12-04T05:59:59.999Z");
	});

	it("D-16: a sale at 19:00 local time stays on its local day", () => {
		const sale = new Date("2026-12-03T19:00:00-06:00");
		const range = businessDayRange("2026-12-03", "2026-12-03");
		expect(sale >= (range.gte as Date) && sale <= (range.lte as Date)).toBe(
			true,
		);
	});

	it("D-16: missing bounds stay open", () => {
		expect(businessDayRange()).toEqual({ gte: undefined, lte: undefined });
	});
});
