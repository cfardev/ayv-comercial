import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authFetch } from "@/lib/auth-fetch.js";
import type {
	CreateUserPayload,
	PaginatedResponse,
	UpdateUserPayload,
	User,
	UserFilters,
} from "../types/api.js";

const API_BASE = "/api";

/** Throws the API message (Spanish) so forms and toasts can show it as is. */
async function request<T>(
	path: string,
	fallbackError: string,
	init?: RequestInit,
): Promise<T> {
	const res = await authFetch(`${API_BASE}${path}`, init);
	if (!res.ok) {
		const error = (await res.json().catch(() => ({}))) as {
			message?: string | string[];
		};
		const message = Array.isArray(error.message)
			? error.message[0]
			: error.message;
		throw new Error(message ?? fallbackError);
	}
	return res.json() as Promise<T>;
}

function fetchUsers(filters: UserFilters): Promise<PaginatedResponse<User>> {
	const params = new URLSearchParams();
	if (filters.search) params.set("search", filters.search);
	if (filters.role) params.set("role", filters.role);
	if (filters.status) params.set("status", filters.status);
	if (filters.page) params.set("page", String(filters.page));
	if (filters.limit) params.set("limit", String(filters.limit));
	return request(`/users?${params.toString()}`, "Error al obtener usuarios");
}

export function useUsers(filters: UserFilters) {
	return useQuery({
		queryKey: ["users", filters],
		queryFn: () => fetchUsers(filters),
	});
}

/** Every mutation refreshes the users lists. */
function useUserMutation<TVariables>(
	mutationFn: (variables: TVariables) => Promise<User>,
) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn,
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: ["users"] });
		},
	});
}

export function useCreateUser() {
	return useUserMutation((data: CreateUserPayload) =>
		request<User>("/users", "Error al crear usuario", {
			method: "POST",
			body: JSON.stringify(data),
		}),
	);
}

export function useUpdateUser() {
	return useUserMutation(
		({ id, data }: { id: string; data: UpdateUserPayload }) =>
			request<User>(`/users/${id}`, "Error al actualizar usuario", {
				method: "PATCH",
				body: JSON.stringify(data),
			}),
	);
}

export function useDeactivateUser() {
	return useUserMutation((id: string) =>
		request<User>(`/users/${id}/deactivate`, "Error al desactivar usuario", {
			method: "POST",
		}),
	);
}

export function useReactivateUser() {
	return useUserMutation((id: string) =>
		request<User>(`/users/${id}/reactivate`, "Error al reactivar usuario", {
			method: "POST",
		}),
	);
}

export function useResetUserPassword() {
	return useUserMutation(({ id, password }: { id: string; password: string }) =>
		request<User>(
			`/users/${id}/reset-password`,
			"Error al restablecer la contraseña",
			{ method: "POST", body: JSON.stringify({ password }) },
		),
	);
}
