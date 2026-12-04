import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authFetch } from "@/lib/auth-fetch.js";
import type {
	Customer,
	CustomerFilters,
	CustomerPayload,
	PaginatedResponse,
} from "../types/api.js";

const API_BASE = "/api";
export const customersQueryKeyRoot = ["customers"] as const;

async function fetchCustomers(
	filters: CustomerFilters,
): Promise<PaginatedResponse<Customer>> {
	const params = new URLSearchParams();
	if (filters.search) params.set("search", filters.search);
	if (filters.type) params.set("type", filters.type);
	if (filters.status) params.set("status", filters.status);
	if (filters.page) params.set("page", String(filters.page));
	if (filters.limit) params.set("limit", String(filters.limit));

	const response = await authFetch(
		`${API_BASE}/customers?${params.toString()}`,
	);
	if (!response.ok) {
		const error = await response.json().catch(() => ({}));
		throw new Error(
			(error as { message?: string }).message ?? "Error al obtener clientes",
		);
	}

	return response.json() as Promise<PaginatedResponse<Customer>>;
}

async function createCustomer(data: CustomerPayload): Promise<Customer> {
	const response = await authFetch(`${API_BASE}/customers`, {
		method: "POST",
		body: JSON.stringify(data),
	});

	if (!response.ok) {
		const error = await response.json().catch(() => ({}));
		throw new Error(
			(error as { message?: string }).message ?? "Error al crear cliente",
		);
	}

	return response.json() as Promise<Customer>;
}

async function updateCustomer(
	id: string,
	data: CustomerPayload,
): Promise<Customer> {
	const response = await authFetch(`${API_BASE}/customers/${id}`, {
		method: "PATCH",
		body: JSON.stringify(data),
	});

	if (!response.ok) {
		const error = await response.json().catch(() => ({}));
		throw new Error(
			(error as { message?: string }).message ?? "Error al actualizar cliente",
		);
	}

	return response.json() as Promise<Customer>;
}

async function deactivateCustomer(id: string): Promise<Customer> {
	const response = await authFetch(`${API_BASE}/customers/${id}/deactivate`, {
		method: "POST",
	});

	if (!response.ok) {
		const error = await response.json().catch(() => ({}));
		throw new Error(
			(error as { message?: string }).message ?? "Error al desactivar cliente",
		);
	}

	return response.json() as Promise<Customer>;
}

async function reactivateCustomer(id: string): Promise<Customer> {
	const response = await authFetch(`${API_BASE}/customers/${id}/reactivate`, {
		method: "POST",
	});

	if (!response.ok) {
		const error = await response.json().catch(() => ({}));
		throw new Error(
			(error as { message?: string }).message ?? "Error al activar cliente",
		);
	}

	return response.json() as Promise<Customer>;
}

async function fetchCustomer(id: string): Promise<Customer> {
	const response = await authFetch(`${API_BASE}/customers/${id}`);
	if (!response.ok) {
		const error = await response.json().catch(() => ({}));
		throw new Error(
			(error as { message?: string }).message ?? "Error al obtener el cliente",
		);
	}
	return response.json() as Promise<Customer>;
}

/** Edit pages: seeded from the router state, refetched by id so a reload keeps the data. */
export function useCustomer(id: string | undefined, initial?: Customer) {
	return useQuery({
		queryKey: [...customersQueryKeyRoot, "detail", id],
		queryFn: () => fetchCustomer(id as string),
		enabled: Boolean(id),
		initialData: initial?.id === id ? initial : undefined,
	});
}

export function useCustomers(filters: CustomerFilters) {
	return useQuery({
		queryKey: [...customersQueryKeyRoot, filters],
		queryFn: () => fetchCustomers(filters),
	});
}

export function useCreateCustomer() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: createCustomer,
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: customersQueryKeyRoot });
		},
	});
}

export function useUpdateCustomer() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({ id, data }: { id: string; data: CustomerPayload }) =>
			updateCustomer(id, data),
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: customersQueryKeyRoot });
		},
	});
}

export function useDeactivateCustomer() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: deactivateCustomer,
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: customersQueryKeyRoot });
		},
	});
}

export function useReactivateCustomer() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: reactivateCustomer,
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: customersQueryKeyRoot });
		},
	});
}
