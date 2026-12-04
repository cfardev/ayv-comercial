import { Transform } from "class-transformer";
import {
	IsEnum,
	IsNotEmpty,
	IsOptional,
	IsString,
	MaxLength,
	ValidateIf,
} from "class-validator";
import { CustomerType } from "../../../../generated/prisma/client.js";
import { trim } from "./create-customer.dto.js";

export class UpdateCustomerDto {
	@IsOptional()
	@IsEnum(CustomerType, {
		message: "El tipo de cliente debe ser INDIVIDUAL o COMPANY",
	})
	type?: CustomerType;

	@IsOptional()
	@Transform(trim)
	@IsString()
	@IsNotEmpty({ message: "El nombre es obligatorio" })
	@MaxLength(150)
	name?: string;

	@IsOptional()
	@ValidateIf((_, value: string | null | undefined) => value !== null)
	@Transform(trim)
	@IsString()
	@MaxLength(20)
	idCard?: string | null;

	@IsOptional()
	@ValidateIf((_, value: string | null | undefined) => value !== null)
	@Transform(trim)
	@IsString()
	@MaxLength(20)
	ruc?: string | null;

	@IsOptional()
	@Transform(trim)
	@IsString()
	@IsNotEmpty({ message: "El teléfono es obligatorio" })
	@MaxLength(30)
	phone?: string;

	@IsOptional()
	@ValidateIf((_, value: string | null | undefined) => value !== null)
	@Transform(trim)
	@IsString()
	@MaxLength(255)
	address?: string | null;
}
