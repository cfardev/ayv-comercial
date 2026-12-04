export type MovementType = "ENTRY" | "EXIT";

export type ReferenceType = "INVENTORY_ENTRY" | "SALE";

export interface InventoryMovement {
	id: string;
	productId: string;
	productCode: string;
	productName: string;
	warehouseId: string;
	warehouseName: string;
	type: MovementType;
	quantity: number;
	previousQuantity: number;
	newQuantity: number;
	referenceType: ReferenceType;
	referenceId: string;
	userId: string;
	userFullName: string;
	createdAt: string;
}

export interface MovementUser {
	id: string;
	fullName: string;
}

export interface InventoryMovementFilters {
	movementType?: MovementType;
	startDate?: string;
	endDate?: string;
	productId?: string;
	warehouseId?: string;
	createdBy?: string;
	sortBy?: string;
	sortOrder?: "asc" | "desc";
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
