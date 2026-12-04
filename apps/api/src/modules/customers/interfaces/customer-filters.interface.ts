import type { CustomerType } from "../../../../generated/prisma/client.js";

export interface CustomerFilters {
	search?: string;
	type?: CustomerType;
	isActive?: "true" | "false" | "ALL";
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
