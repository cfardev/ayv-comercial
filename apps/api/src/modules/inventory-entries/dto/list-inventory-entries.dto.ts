import { IsDateString, IsOptional, IsString } from "class-validator";

export class ListInventoryEntriesDto {
	@IsOptional()
	@IsString()
	supplierId?: string;

	@IsOptional()
	@IsString()
	warehouseId?: string;

	/** Entries with at least one line of this product. */
	@IsOptional()
	@IsString()
	productId?: string;

	@IsOptional()
	@IsDateString({}, { message: "La fecha inicial no es válida." })
	fromDate?: string;

	@IsOptional()
	@IsDateString({}, { message: "La fecha final no es válida." })
	toDate?: string;

	@IsOptional()
	@IsString()
	page?: string;

	@IsOptional()
	@IsString()
	limit?: string;
}
