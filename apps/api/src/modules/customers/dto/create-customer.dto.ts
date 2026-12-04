import { Transform, type TransformFnParams } from "class-transformer";
import {
	IsEnum,
	IsNotEmpty,
	IsOptional,
	IsString,
	MaxLength,
} from "class-validator";
import { CustomerType } from "../../../../generated/prisma/client.js";

export const trim = ({ value }: TransformFnParams) =>
	typeof value === "string" ? value.trim() : value;

// Per-type rules and id card / RUC normalization live in CustomersService:
// on update they depend on the stored customer.
export class CreateCustomerDto {
	@IsEnum(CustomerType, {
		message: "El tipo de cliente debe ser INDIVIDUAL o COMPANY",
	})
	type!: CustomerType;

	@Transform(trim)
	@IsString()
	@IsNotEmpty({ message: "El nombre es obligatorio" })
	@MaxLength(150)
	name!: string;

	@IsOptional()
	@Transform(trim)
	@IsString()
	@MaxLength(20)
	idCard?: string;

	@IsOptional()
	@Transform(trim)
	@IsString()
	@MaxLength(20)
	ruc?: string;

	@Transform(trim)
	@IsString()
	@IsNotEmpty({ message: "El teléfono es obligatorio" })
	@MaxLength(30)
	phone!: string;

	@IsOptional()
	@Transform(trim)
	@IsString()
	@MaxLength(255)
	address?: string;
}
