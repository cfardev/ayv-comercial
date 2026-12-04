import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authFetch } from "@/lib/auth-fetch.js";
import { salesQueryKeyRoot } from "@/modules/sales/hooks/use-sales.js";
import type {
	Invoice,
	InvoiceFilters,
	PaginatedResponse,
	PendingInvoice,
} from "../types/api.js";

const API_BASE = "/api/invoices";
export const invoicesQueryKeyRoot = ["invoices"] as const;

/** Throws the API message (Spanish) so screens can show it as is (409 already invoiced, 422 no RUC). */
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

function toQuery(params: object): string {
	const query = new URLSearchParams();
	for (const [key, value] of Object.entries(params)) {
		if (value !== undefined && value !== "") query.set(key, String(value));
	}
	return query.toString();
}

/** Confirmed sales waiting for their invoice; `search` matches the customer or the seller. */
export function usePendingInvoices(params: {
	search?: string;
	page: number;
	limit: number;
}) {
	return useQuery({
		queryKey: [...invoicesQueryKeyRoot, "pending", params],
		queryFn: async () =>
			readJson<PaginatedResponse<PendingInvoice>>(
				await authFetch(`${API_BASE}/pending?${toQuery(params)}`),
				"Error al obtener las ventas por facturar",
			),
		// Rows carry the customer's current data, which is edited on another screen (a missing RUC).
		staleTime: 0,
	});
}

export function useInvoices(filters: InvoiceFilters) {
	return useQuery({
		queryKey: [...invoicesQueryKeyRoot, "list", filters],
		queryFn: async () =>
			readJson<PaginatedResponse<Invoice>>(
				await authFetch(`${API_BASE}?${toQuery(filters)}`),
				"Error al obtener las facturas",
			),
	});
}

export function useInvoice(id: string | undefined) {
	return useQuery({
		queryKey: [...invoicesQueryKeyRoot, "detail", id],
		queryFn: async () =>
			readJson<Invoice>(
				await authFetch(`${API_BASE}/${id}`),
				"Error al obtener la factura",
			),
		enabled: Boolean(id),
	});
}

/** Issuing moves the sale to `INVOICED`, so the sales screens refresh too; a 409 also means the row is stale. */
export function useCreateInvoice() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async (saleId: string) =>
			readJson<Invoice>(
				await authFetch(API_BASE, {
					method: "POST",
					body: JSON.stringify({ saleId }),
				}),
				"Error al emitir la factura",
			),
		onSettled: () => {
			for (const queryKey of [invoicesQueryKeyRoot, salesQueryKeyRoot]) {
				void queryClient.invalidateQueries({ queryKey });
			}
		},
	});
}
