import type { SaleStatus } from "../../../../generated/prisma/client.js";
import type { SaleEntity } from "../entities/sale.entity.js";

export interface SaleFilters {
	customerId?: string;
	sellerId?: string;
	status?: SaleStatus;
	from?: string;
	to?: string;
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

export interface SaleWithItems extends SaleEntity {
	items: NonNullable<SaleEntity["items"]>;
}

/** Who acts on a sale: the JWT user and role. */
export interface SaleActor {
	userId: string;
	role: string | undefined;
}

/** What `confirmSale` needs: the stored lines are enough. */
export interface SaleToConfirm {
	id: string;
	items: { productId: string; warehouseId: string; quantity: number }[];
}
