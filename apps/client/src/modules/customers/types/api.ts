export type CustomerType = "INDIVIDUAL" | "COMPANY";

export const CUSTOMER_TYPE_LABELS: Record<CustomerType, string> = {
	INDIVIDUAL: "Persona natural",
	COMPANY: "Empresa",
};

export interface Customer {
	id: string;
	type: CustomerType;
	name: string;
	idCard: string | null;
	ruc: string | null;
	phone: string;
	address: string | null;
	isActive: boolean;
	createdAt: string;
	updatedAt: string;
}

export interface CustomerFilters {
	search?: string;
	type?: CustomerType;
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

export interface CustomerPayload {
	type: CustomerType;
	name: string;
	idCard: string | null;
	ruc: string | null;
	phone: string;
	address: string | null;
}
