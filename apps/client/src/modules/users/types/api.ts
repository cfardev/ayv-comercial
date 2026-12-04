import type { UserRole } from "@/lib/user-roles.js";

export type UserStatus = "ACTIVE" | "INACTIVE";

export interface User {
	id: string;
	fullName: string;
	username: string;
	email: string | null;
	status: UserStatus;
	role: { slug: UserRole; name: string };
	createdAt: string;
	updatedAt: string;
}

export interface PaginatedResponse<T> {
	data: T[];
	total: number;
	page: number;
	limit: number;
	totalPages: number;
}

export interface UserFilters {
	search?: string;
	role?: UserRole;
	/** Omitted means active only (API default). */
	status?: "true" | "false" | "ALL";
	page?: number;
	limit?: number;
}

export interface CreateUserPayload {
	fullName: string;
	username: string;
	email: string | null;
	password: string;
	role: UserRole;
}

export type UpdateUserPayload = Omit<CreateUserPayload, "password">;
