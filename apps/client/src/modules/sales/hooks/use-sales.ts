import {
	useMutation,
	useQueries,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { authFetch } from "@/lib/auth-fetch.js";
import { alertsQueryKeyRoot } from "@/modules/alerts/hooks/use-alerts.js";
import { customersQueryKeyRoot } from "@/modules/customers/hooks/use-customers.js";
import type { Customer } from "@/modules/customers/types/api.js";
import { stockQueryKeyRoot } from "@/modules/inventory-stock/hooks/use-stock.js";
import type { StockItem } from "@/modules/inventory-stock/types/api.js";
import type {
	PaginatedResponse,
	Sale,
	SaleFilters,
	SalePayload,
} from "../types/api.js";

const API_BASE = "/api/sales";
export const salesQueryKeyRoot = ["sales"] as const;

/** Throws the API message (Spanish) so forms can show it as is. */
async function readJson<T>(res: Response, errorMessage: string): Promise<T> {
	if (!res.ok) {
		const data = (await res.json().catch(() => ({}))) as {
			message?: string | string[];
		};
		const message = Array.isArray(data.message)
			? data.message[0]
			: data.message;
		throw new Error(message ?? errorMessage);
	}
	return res.json() as Promise<T>;
}

export function useSales(filters: SaleFilters) {
	const params = new URLSearchParams();
	for (const [key, value] of Object.entries(filters)) {
		if (value !== undefined && value !== "") params.set(key, String(value));
	}
	return useQuery({
		queryKey: [...salesQueryKeyRoot, "list", filters],
		queryFn: async () =>
			readJson<PaginatedResponse<Sale>>(
				await authFetch(`${API_BASE}?${params.toString()}`),
				"Error al obtener las ventas",
			),
	});
}

export function useSale(id: string | undefined) {
	return useQuery({
		queryKey: [...salesQueryKeyRoot, "detail", id],
		queryFn: async () =>
			readJson<Sale>(
				await authFetch(`${API_BASE}/${id}`),
				"Error al obtener la venta",
			),
		enabled: Boolean(id),
	});
}

/** A confirmed sale moves stock, movements and alerts, so those refresh too. */
function useSaleMutation<TVariables>(
	mutationFn: (variables: TVariables) => Promise<Sale>,
) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn,
		onSuccess: () => {
			for (const queryKey of [
				salesQueryKeyRoot,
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

export function useCreateSale() {
	return useSaleMutation(async (payload: SalePayload) =>
		readJson<Sale>(
			await authFetch(API_BASE, {
				method: "POST",
				body: JSON.stringify(payload),
			}),
			"Error al registrar la venta",
		),
	);
}

/** Resubmits a rejected sale (`IN_PROGRESS`) with its corrected lines. */
export function useResubmitSale(id: string) {
	return useSaleMutation(async (payload: SalePayload) =>
		readJson<Sale>(
			await authFetch(`${API_BASE}/${id}`, {
				method: "PUT",
				body: JSON.stringify(payload),
			}),
			"Error al reenviar la venta",
		),
	);
}

/** `GET /api/customers/search`: active customers by name, ID card, RUC or phone (max 10). */
export function useCustomerSearch(q: string) {
	return useQuery({
		queryKey: [...customersQueryKeyRoot, "search", q],
		queryFn: async () =>
			readJson<Customer[]>(
				await authFetch(`/api/customers/search?q=${encodeURIComponent(q)}`),
				"Error al buscar clientes",
			),
	});
}

/** Current price and stock of each product of a sale being corrected (404 = no longer for sale). */
export function useStockItems(productIds: string[], enabled: boolean) {
	return useQueries({
		queries: productIds.map((id) => ({
			queryKey: [...stockQueryKeyRoot, "detail", id],
			queryFn: async () =>
				readJson<StockItem>(
					await authFetch(`/api/stock/${id}`),
					"Error al obtener el producto",
				),
			enabled,
			retry: false,
		})),
	});
}
