import { skipToken, useQuery } from "@tanstack/react-query";
import { authFetch } from "@/lib/auth-fetch.js";
import { REPORTS, type ReportType } from "../utils/report-definitions.js";
import type { ReportPeriod } from "../utils/report-period.js";

export interface ReportRequest {
	type: ReportType;
	period: ReportPeriod;
}

export async function fetchReport({ type, period }: ReportRequest) {
	const { endpoint, params, toTable } = REPORTS[type];
	const query = new URLSearchParams({ ...params, ...period });
	const res = await authFetch(`/api/reports/${endpoint}?${query.toString()}`);
	const body = await res.json().catch(() => ({}));
	if (!res.ok) {
		const message = Array.isArray(body.message)
			? body.message[0]
			: body.message;
		throw new Error(message ?? "Error al generar el reporte");
	}
	return toTable(body.data);
}

/** Nothing is fetched until the user presses «Generar» (`request` stays null). */
export function useReport(request: ReportRequest | null) {
	return useQuery({
		queryKey: ["reports", request],
		queryFn: request ? () => fetchReport(request) : skipToken,
	});
}
