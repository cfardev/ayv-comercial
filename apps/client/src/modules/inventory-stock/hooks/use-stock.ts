import { useQuery } from "@tanstack/react-query";
import { authFetch } from "@/lib/auth-fetch.js";
import type {
	PaginatedResponse,
	StockFilters,
	StockItem,
	Warehouse,
} from "../types/api.js";

async function getJson<T>(url: string, errorMessage: string): Promise<T> {
	const res = await authFetch(url);
	if (!res.ok) {
		const data = await res.json().catch(() => ({}));
		throw new Error((data as { message?: string }).message ?? errorMessage);
	}
	return res.json() as Promise<T>;
}

export const stockQueryKeyRoot = ["inventory-stock"] as const;

export function useStock(filters: StockFilters) {
	const params = new URLSearchParams();
	for (const [key, value] of Object.entries(filters)) {
		if (value !== undefined && value !== "") params.set(key, String(value));
	}
	return useQuery({
		queryKey: [...stockQueryKeyRoot, "list", filters],
		queryFn: () =>
			getJson<PaginatedResponse<StockItem>>(
				`/api/stock?${params.toString()}`,
				"Error al obtener existencias",
			),
		staleTime: 30_000,
		// Stock changes with entries and sales made by others.
		refetchInterval: 60_000,
	});
}

export function useWarehouses() {
	return useQuery({
		queryKey: ["warehouses"],
		queryFn: () =>
			getJson<Warehouse[]>("/api/warehouses", "Error al obtener bodegas"),
		staleTime: Number.POSITIVE_INFINITY,
	});
}
