import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authFetch } from "@/lib/auth-fetch.js";
import { stockQueryKeyRoot } from "@/modules/inventory-stock/hooks/use-stock.js";
import type { LowStockAlert } from "../types/api.js";

async function getJson<T>(url: string, errorMessage: string): Promise<T> {
	const res = await authFetch(url);
	if (!res.ok) {
		const data = await res.json().catch(() => ({}));
		throw new Error((data as { message?: string }).message ?? errorMessage);
	}
	return res.json() as Promise<T>;
}

export const alertsQueryKeyRoot = ["alerts"] as const;

// Alerts are computed from stock at query time, which entries and sales by others change.
const REFRESH_MS = 60_000;

export function useLowStockAlerts() {
	return useQuery({
		queryKey: [...alertsQueryKeyRoot, "low-stock"],
		queryFn: () =>
			getJson<LowStockAlert[]>(
				"/api/alerts/low-stock",
				"Error al obtener las alertas",
			),
		refetchInterval: REFRESH_MS,
	});
}

export function useLowStockCount() {
	return useQuery({
		queryKey: [...alertsQueryKeyRoot, "low-stock-count"],
		queryFn: () =>
			getJson<{ count: number }>(
				"/api/alerts/low-stock/count",
				"Error al obtener las alertas",
			),
		refetchInterval: REFRESH_MS,
	});
}

async function updateThreshold(
	productId: string,
	lowStockThreshold: number,
): Promise<void> {
	const res = await authFetch(`/api/products/${productId}/threshold`, {
		method: "PATCH",
		body: JSON.stringify({ lowStockThreshold }),
	});
	if (!res.ok) {
		const data = await res.json().catch(() => ({}));
		throw new Error(
			(data as { message?: string }).message ?? "Error al guardar el umbral",
		);
	}
}

export function useUpdateThreshold() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: (vars: { productId: string; lowStockThreshold: number }) =>
			updateThreshold(vars.productId, vars.lowStockThreshold),
		onSuccess: () => {
			// Existencias derives «Stock bajo» from the threshold; the product form shows it.
			void qc.invalidateQueries({ queryKey: alertsQueryKeyRoot });
			void qc.invalidateQueries({ queryKey: stockQueryKeyRoot });
			void qc.invalidateQueries({ queryKey: ["products"] });
		},
	});
}
