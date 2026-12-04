import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authFetch } from "@/lib/auth-fetch.js";
import { alertsQueryKeyRoot } from "@/modules/alerts/hooks/use-alerts.js";
import { stockQueryKeyRoot } from "@/modules/inventory-stock/hooks/use-stock.js";
import type { PaginatedResponse, PendingSale } from "../types/api.js";

const API_BASE = "/api/sales";
// Under "sales", so whatever refreshes the sales list refreshes the queue too.
const pendingQueryKeyRoot = ["sales", "pending-authorization"] as const;

async function readJson<T>(res: Response, errorMessage: string): Promise<T> {
	if (!res.ok) {
		const data = await res.json().catch(() => ({}));
		throw new Error((data as { message?: string }).message ?? errorMessage);
	}
	return res.json() as Promise<T>;
}

/** D-05: the queue, oldest first. The home widget reads `total` from page 1. */
export function usePendingSales(page = 1, limit = 10) {
	return useQuery({
		queryKey: [...pendingQueryKeyRoot, { page, limit }],
		queryFn: async () =>
			readJson<PaginatedResponse<PendingSale>>(
				await authFetch(
					`${API_BASE}/pending-authorization?page=${page}&limit=${limit}`,
				),
				"Error al obtener las ventas por autorizar",
			),
		// Sellers add sales to the queue at any time.
		refetchInterval: 60_000,
	});
}

export function useAuthorizeSale() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async (id: string) =>
			readJson<PendingSale>(
				await authFetch(`${API_BASE}/${id}/authorize`, { method: "POST" }),
				"Error al autorizar la venta",
			),
		// A 409 (already handled, or no stock) also means the queue is stale.
		onSettled: () => {
			// Approving confirms the sale: stock leaves the warehouses (alerts, movements).
			for (const queryKey of [
				["sales"],
				alertsQueryKeyRoot,
				stockQueryKeyRoot,
				["inventory-movements"],
			]) {
				void queryClient.invalidateQueries({ queryKey });
			}
		},
	});
}

export function useRejectSale() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async ({ id, reason }: { id: string; reason: string }) =>
			readJson<PendingSale>(
				await authFetch(`${API_BASE}/${id}/reject`, {
					method: "POST",
					body: JSON.stringify({ reason }),
				}),
				"Error al rechazar la venta",
			),
		onSettled: () => {
			void queryClient.invalidateQueries({ queryKey: ["sales"] });
		},
	});
}
