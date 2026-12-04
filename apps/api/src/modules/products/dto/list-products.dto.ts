import { IsIn, IsOptional, IsString } from "class-validator";

export class ListProductsDto {
	/** Matches name, brand name or barcode. */
	@IsOptional()
	@IsString()
	search?: string;

	/** Omitted → active products only. */
	@IsOptional()
	@IsIn(["true", "false", "ALL"])
	status?: "true" | "false" | "ALL";

	@IsOptional()
	@IsString()
	brandId?: string;

	@IsOptional()
	@IsString()
	minPrice?: string;

	@IsOptional()
	@IsString()
	maxPrice?: string;

	@IsOptional()
	@IsString()
	page?: string;

	@IsOptional()
	@IsString()
	limit?: string;
}
