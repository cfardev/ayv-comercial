import { Transform } from "class-transformer";
import {
	IsEmail,
	IsNotEmpty,
	IsOptional,
	IsString,
	Matches,
	MaxLength,
	ValidateIf,
} from "class-validator";
import {
	RUC_MESSAGE,
	RUC_PATTERN,
	transformRuc,
} from "./create-supplier.dto.js";

export class UpdateSupplierDto {
	// ValidateIf instead of IsOptional: name and ruc may be omitted but never cleared with null.
	@ValidateIf((_, value) => value !== undefined)
	@IsString()
	@IsNotEmpty({ message: "El nombre es obligatorio." })
	@MaxLength(100, { message: "El nombre admite como máximo 100 caracteres." })
	name?: string;

	@ValidateIf((_, value) => value !== undefined)
	@Transform(transformRuc)
	@IsString({ message: RUC_MESSAGE })
	@Matches(RUC_PATTERN, { message: RUC_MESSAGE })
	ruc?: string;

	@IsOptional()
	@IsString()
	@MaxLength(100, {
		message: "El contacto admite como máximo 100 caracteres.",
	})
	contactName?: string | null;

	@IsOptional()
	@IsString()
	@MaxLength(30, { message: "El teléfono admite como máximo 30 caracteres." })
	phone?: string | null;

	@IsOptional()
	@IsEmail({}, { message: "El correo electrónico no es válido." })
	@MaxLength(255, { message: "El correo admite como máximo 255 caracteres." })
	email?: string | null;

	@IsOptional()
	@IsString()
	@MaxLength(255, {
		message: "La dirección admite como máximo 255 caracteres.",
	})
	address?: string | null;
}
