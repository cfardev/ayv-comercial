import { Type } from "class-transformer";
import {
	IsDateString,
	IsEnum,
	IsInt,
	IsOptional,
	IsString,
	Max,
	Min,
} from "class-validator";
import { SaleStatus } from "../../../../generated/prisma/client.js";

export class ListSalesDto {
	@IsOptional()
	@IsString()
	customerId?: string;

	/** Ignored for users without `sales:read-all` (BR-SAL-10). */
	@IsOptional()
	@IsString()
	sellerId?: string;

	@IsOptional()
	@IsEnum(SaleStatus, { message: "El estado de la venta no es válido." })
	status?: SaleStatus;

	@IsOptional()
	@IsDateString({}, { message: "La fecha inicial no es válida." })
	from?: string;

	@IsOptional()
	@IsDateString({}, { message: "La fecha final no es válida." })
	to?: string;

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
