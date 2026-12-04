import { describe, expect, it } from "vitest";
import {
	businessToday,
	formatPeriod,
	PERIOD_PRESETS,
} from "./report-period.js";

const preset = (label: string, today: string) =>
	PERIOD_PRESETS.find((p) => p.label === label)?.period(today);

describe("businessToday", () => {
	it("D-16: counts the day in Nicaragua time, not UTC", () => {
		// 03:00 UTC on Dec 5 is still 21:00 on Dec 4 in Managua (UTC−06:00).
		expect(businessToday(new Date("2026-12-05T03:00:00Z"))).toBe("2026-12-04");
		expect(businessToday(new Date("2026-12-05T06:00:00Z"))).toBe("2026-12-05");
	});
});

describe("PERIOD_PRESETS", () => {
	it("«Este mes» runs from the 1st to today", () => {
		expect(preset("Este mes", "2026-12-04")).toEqual({
			from: "2026-12-01",
			to: "2026-12-04",
		});
	});

	it("«Mes anterior» is the whole previous month, across a year and a leap February", () => {
		expect(preset("Mes anterior", "2026-12-04")).toEqual({
			from: "2026-11-01",
			to: "2026-11-30",
		});
		expect(preset("Mes anterior", "2027-01-15")).toEqual({
			from: "2026-12-01",
			to: "2026-12-31",
		});
		expect(preset("Mes anterior", "2028-03-31")).toEqual({
			from: "2028-02-01",
			to: "2028-02-29",
		});
	});

	it("«Últimos 90 días» counts today as one of the 90", () => {
		expect(preset("Últimos 90 días", "2026-12-04")).toEqual({
			from: "2026-09-06",
			to: "2026-12-04",
		});
	});
});

describe("formatPeriod", () => {
	it("writes both days as dd/mm/yyyy", () => {
		expect(formatPeriod({ from: "2026-03-01", to: "2026-03-31" })).toBe(
			"Periodo: 01/03/2026 al 31/03/2026",
		);
	});
});
