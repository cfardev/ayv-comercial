import { Type } from "class-transformer";
import {
	IsEnum,
	IsIn,
	IsInt,
	IsOptional,
	IsString,
	Max,
	MaxLength,
	Min,
} from "class-validator";
import { CustomerType } from "../../../../generated/prisma/client.js";

export class ListCustomersDto {
	@IsOptional()
	@IsString()
	@MaxLength(200)
	search?: string;

	@IsOptional()
	@IsEnum(CustomerType, {
		message: "El tipo de cliente debe ser INDIVIDUAL o COMPANY",
	})
	type?: CustomerType;

	@IsOptional()
	@IsIn(["true", "false", "ALL"])
	status?: "true" | "false" | "ALL";

	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(1)
	page?: number;

	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(1)
	@Max(100)
	limit?: number;
}
