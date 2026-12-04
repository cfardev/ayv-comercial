import {
	IsEnum,
	IsNotEmpty,
	IsOptional,
	IsString,
	MaxLength,
	ValidateIf,
} from "class-validator";
import { CustomerType } from "../../../../generated/prisma/client.js";

export class UpdateCustomerDto {
	@IsOptional()
	@IsEnum(CustomerType, {
		message: "El tipo de cliente debe ser INDIVIDUAL o COMPANY",
	})
	type?: CustomerType;

	@IsOptional()
	@IsString()
	@IsNotEmpty()
	@MaxLength(150)
	name?: string;

	@IsOptional()
	@ValidateIf((_, value: string | null | undefined) => value !== null)
	@IsString()
	@MaxLength(20)
	idCard?: string | null;

	@IsOptional()
	@ValidateIf((_, value: string | null | undefined) => value !== null)
	@IsString()
	@MaxLength(20)
	ruc?: string | null;

	@IsOptional()
	@IsString()
	@IsNotEmpty()
	@MaxLength(30)
	phone?: string;

	@IsOptional()
	@ValidateIf((_, value: string | null | undefined) => value !== null)
	@IsString()
	@MaxLength(255)
	address?: string | null;
}
