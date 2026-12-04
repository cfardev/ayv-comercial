import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchReport } from "./use-report.js";

const mockAuthFetch = vi.fn();
vi.mock("@/lib/auth-fetch.js", () => ({
	authFetch: (...args: unknown[]) => mockAuthFetch(...args),
}));

const period = { from: "2026-03-01", to: "2026-03-31" };

function answer(status: number, body: unknown) {
	mockAuthFetch.mockResolvedValueOnce(
		new Response(JSON.stringify(body), { status }),
	);
}

afterEach(() => {
	mockAuthFetch.mockReset();
});

describe("fetchReport", () => {
	it.each([
		[
			"top-products",
			"/api/reports/product-movement?order=top&limit=all&from=2026-03-01&to=2026-03-31",
		],
		[
			"bottom-products",
			"/api/reports/product-movement?order=bottom&limit=all&from=2026-03-01&to=2026-03-31",
		],
		[
			"sales-by-seller",
			"/api/reports/sales-by-seller?from=2026-03-01&to=2026-03-31",
		],
		["roi-by-entry", "/api/reports/roi-by-entry?from=2026-03-01&to=2026-03-31"],
	] as const)("asks %s for the chosen period", async (type, url) => {
		answer(200, { data: [] });

		const table = await fetchReport({ type, period });

		expect(mockAuthFetch).toHaveBeenCalledWith(url);
		expect(table.rows).toEqual([]);
	});

	it("turns the API rows into table rows", async () => {
		answer(200, {
			data: [
				{
					sellerId: "u-1",
					sellerName: "Luis",
					salesCount: 2,
					subtotal: "800.00",
					discountTotal: "100.00",
					total: "700.00",
				},
			],
		});

		const table = await fetchReport({ type: "sales-by-seller", period });

		expect(table.rows).toEqual([
			{ id: "u-1", cells: ["Luis", 2, 800, 100, 700] },
		]);
	});

	it("throws the API message so the page can show it", async () => {
		answer(400, {
			message: ["La fecha final es obligatoria y debe ser válida."],
		});

		await expect(fetchReport({ type: "roi-by-entry", period })).rejects.toThrow(
			"La fecha final es obligatoria y debe ser válida.",
		);
	});
});
