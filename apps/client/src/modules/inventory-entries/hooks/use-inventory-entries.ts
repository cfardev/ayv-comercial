import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authFetch } from "@/lib/auth-fetch.js";
import { alertsQueryKeyRoot } from "@/modules/alerts/hooks/use-alerts.js";
import { stockQueryKeyRoot } from "@/modules/inventory-stock/hooks/use-stock.js";
import type {
	CostHistoryRow,
	CreateInventoryEntryPayload,
	InventoryEntry,
	InventoryEntryFilters,
	PaginatedResponse,
} from "../types/api.js";

const API_BASE = "/api/inventory-entries";
export const inventoryEntriesQueryKeyRoot = ["inventory-entries"] as const;

async function readJson<T>(res: Response, errorMessage: string): Promise<T> {
	if (!res.ok) {
		const data = await res.json().catch(() => ({}));
		throw new Error((data as { message?: string }).message ?? errorMessage);
	}
	return res.json() as Promise<T>;
}

export function useInventoryEntries(filters: InventoryEntryFilters) {
	const params = new URLSearchParams();
	for (const [key, value] of Object.entries(filters)) {
		if (value !== undefined && value !== "") params.set(key, String(value));
	}
	return useQuery({
		queryKey: [...inventoryEntriesQueryKeyRoot, "list", filters],
		queryFn: async () =>
			readJson<PaginatedResponse<InventoryEntry>>(
				await authFetch(`${API_BASE}?${params.toString()}`),
				"Error al obtener las entradas",
			),
	});
}

export function useInventoryEntry(id: string | null) {
	return useQuery({
		queryKey: [...inventoryEntriesQueryKeyRoot, "detail", id],
		queryFn: async () =>
			readJson<InventoryEntry>(
				await authFetch(`${API_BASE}/${id}`),
				"Error al obtener la entrada",
			),
		enabled: Boolean(id),
	});
}

export function useCostHistory(productId: string) {
	return useQuery({
		queryKey: [...inventoryEntriesQueryKeyRoot, "cost-history", productId],
		queryFn: async () =>
			readJson<CostHistoryRow[]>(
				await authFetch(`${API_BASE}/cost-history/${productId}`),
				"Error al obtener el historial de costos",
			),
		enabled: Boolean(productId),
	});
}

export function useCreateInventoryEntry() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async (payload: CreateInventoryEntryPayload) =>
			readJson<InventoryEntry>(
				await authFetch(API_BASE, {
					method: "POST",
					body: JSON.stringify(payload),
				}),
				"Error al registrar la entrada",
			),
		onSuccess: () => {
			// An entry changes stock and each product's reference cost.
			for (const queryKey of [
				inventoryEntriesQueryKeyRoot,
				stockQueryKeyRoot,
				["products"],
				["inventory-movements"],
				alertsQueryKeyRoot,
			]) {
				void queryClient.invalidateQueries({ queryKey });
			}
		},
	});
}
