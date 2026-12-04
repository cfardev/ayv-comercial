import type { UserRole } from "../../../../generated/prisma/client.js";

export interface UserFilters {
	search?: string;
	role?: UserRole;
	status?: "true" | "false" | "ALL";
	page?: number;
	limit?: number;
}

export interface PaginatedResult<T> {
	data: T[];
	total: number;
	page: number;
	limit: number;
	totalPages: number;
}
