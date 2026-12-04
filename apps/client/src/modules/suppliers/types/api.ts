export interface Supplier {
	id: string;
	name: string;
	ruc: string;
	contactName: string | null;
	phone: string | null;
	email: string | null;
	address: string | null;
	status: boolean;
	createdAt: string;
	updatedAt: string;
}

/** Row of `GET /api/suppliers/picker`: active suppliers only. */
export interface SupplierSummary {
	id: string;
	name: string;
	ruc: string;
}

export interface SupplierFilters {
	search?: string;
	status?: "true" | "false" | "ALL";
	page?: number;
	limit?: number;
}

export interface PaginatedResponse<T> {
	data: T[];
	total: number;
	page: number;
	limit: number;
	totalPages: number;
}

/** Optional fields go as `null` when blank, so an edit can clear them. */
export interface CreateSupplierPayload {
	name: string;
	ruc: string;
	contactName: string | null;
	phone: string | null;
	email: string | null;
	address: string | null;
}

export type UpdateSupplierPayload = Partial<CreateSupplierPayload>;
