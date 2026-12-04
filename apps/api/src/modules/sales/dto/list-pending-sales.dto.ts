import { Type } from "class-transformer";
import { IsInt, IsOptional, Max, Min } from "class-validator";

/** Query of `GET /sales/pending-authorization`: pagination only (RNF-3). */
export class ListPendingSalesDto {
	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(1)
	page?: number;

	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(1)
	@Max(100, { message: "El límite máximo es 100." })
	limit?: number;
}
