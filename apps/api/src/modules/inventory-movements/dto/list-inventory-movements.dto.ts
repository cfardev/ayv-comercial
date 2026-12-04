import {
	IsBooleanString,
	IsDateString,
	IsIn,
	IsNumberString,
	IsOptional,
	IsString,
} from "class-validator";

const VALID_SORT_ORDERS = ["asc", "desc"] as const;

const VALID_SORT_FIELDS = ["createdAt", "productName", "quantity"] as const;

const VALID_MOVEMENT_TYPES = ["ENTRY", "EXIT"] as const;

export class ListInventoryMovementsDto {
	@IsOptional()
	@IsIn([...VALID_MOVEMENT_TYPES])
	movementType?: string;

	@IsOptional()
	@IsDateString({}, { message: "La fecha inicial no es válida." })
	startDate?: string;

	@IsOptional()
	@IsDateString({}, { message: "La fecha final no es válida." })
	endDate?: string;

	@IsOptional()
	@IsString()
	productId?: string;

	@IsOptional()
	@IsString()
	warehouseId?: string;

	@IsOptional()
	@IsString()
	createdBy?: string;

	@IsOptional()
	@IsBooleanString()
	includeInactiveProducts?: string;

	@IsOptional()
	@IsIn([...VALID_SORT_FIELDS])
	sortBy?: string;

	@IsOptional()
	@IsIn([...VALID_SORT_ORDERS])
	sortOrder?: string;

	@IsOptional()
	@IsNumberString()
	page?: string;

	@IsOptional()
	@IsNumberString()
	limit?: string;
}
