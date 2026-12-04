import { Transform } from "class-transformer";
import {
	IsEmail,
	IsNotEmpty,
	IsOptional,
	IsString,
	Matches,
	MaxLength,
} from "class-validator";

export const RUC_PATTERN = /^[A-Z0-9]{14}$/;
export const RUC_MESSAGE = "El RUC debe tener 14 caracteres alfanuméricos.";

/** Drops spaces and hyphens and uppercases, so "j031-0000000001" and "J0310000000001" are the same RUC. */
export function normalizeRuc(value: string): string {
	return value.replace(/[\s-]/g, "").toUpperCase();
}

export function transformRuc({ value }: { value: unknown }): unknown {
	return typeof value === "string" ? normalizeRuc(value) : value;
}

export class CreateSupplierDto {
	@IsString()
	@IsNotEmpty({ message: "El nombre es obligatorio." })
	@MaxLength(100, { message: "El nombre admite como máximo 100 caracteres." })
	name!: string;

	@Transform(transformRuc)
	@IsString({ message: RUC_MESSAGE })
	@Matches(RUC_PATTERN, { message: RUC_MESSAGE })
	ruc!: string;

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
