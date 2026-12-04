import {
	IsEnum,
	IsNotEmpty,
	IsOptional,
	IsString,
	MaxLength,
} from "class-validator";
import { CustomerType } from "../../../../generated/prisma/client.js";

// TODO(T-006): per-type rules (RUC required for COMPANY) and id card / RUC normalization.
export class CreateCustomerDto {
	@IsEnum(CustomerType, {
		message: "El tipo de cliente debe ser INDIVIDUAL o COMPANY",
	})
	type!: CustomerType;

	@IsString()
	@IsNotEmpty()
	@MaxLength(150)
	name!: string;

	@IsOptional()
	@IsString()
	@MaxLength(20)
	idCard?: string;

	@IsOptional()
	@IsString()
	@MaxLength(20)
	ruc?: string;

	@IsString()
	@IsNotEmpty()
	@MaxLength(30)
	phone!: string;

	@IsOptional()
	@IsString()
	@MaxLength(255)
	address?: string;
}
