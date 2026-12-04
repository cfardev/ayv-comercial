import { useQuery } from "@tanstack/react-query";
import { authFetch } from "@/lib/auth-fetch.js";
import type {
	InventoryMovement,
	InventoryMovementFilters,
	MovementUser,
	PaginatedResponse,
} from "../types/api.js";

const API_BASE = "/api/inventory-movements";

async function getJson<T>(url: string, fallbackMessage: string): Promise<T> {
	const res = await authFetch(url);
	if (!res.ok) {
		const data = await res.json().catch(() => ({}));
		throw new Error((data as { message?: string }).message ?? fallbackMessage);
	}
	return res.json() as Promise<T>;
}

function fetchMovements(
	filters: InventoryMovementFilters,
	fallbackMessage = "Error al obtener movimientos de inventario",
): Promise<PaginatedResponse<InventoryMovement>> {
	// S-07: the kardex is an audit log, so movements of deactivated products stay listed.
	const params = new URLSearchParams({ includeInactiveProducts: "true" });
	for (const [key, value] of Object.entries(filters)) {
		if (value) params.set(key, String(value));
	}
	return getJson(`${API_BASE}?${params.toString()}`, fallbackMessage);
}

export const inventoryMovementsQueryKeyRoot = ["inventory-movements"] as const;

const EXPORT_PAGE_SIZE = 100;

export async function fetchAllMovementsForExport(
	filters: Omit<InventoryMovementFilters, "page" | "limit">,
): Promise<InventoryMovement[]> {
	const allData: InventoryMovement[] = [];
	let page = 1;
	let totalPages = 1;

	do {
		const json = await fetchMovements(
			{ ...filters, page, limit: EXPORT_PAGE_SIZE },
			"Error al obtener movimientos para exportar",
		);
		allData.push(...json.data);
		totalPages = json.totalPages;
		page++;
	} while (page <= totalPages);

	return allData;
}

export function useInventoryMovements(filters: InventoryMovementFilters) {
	return useQuery({
		queryKey: [...inventoryMovementsQueryKeyRoot, "list", filters],
		queryFn: () => fetchMovements(filters),
		staleTime: 30_000,
	});
}

/** Users who wrote movements; `/api/users` is ADMIN-only. */
export function useMovementUsers() {
	return useQuery({
		queryKey: [...inventoryMovementsQueryKeyRoot, "users"],
		queryFn: () =>
			getJson<MovementUser[]>(`${API_BASE}/users`, "Error al obtener usuarios"),
		staleTime: 30_000,
	});
}
