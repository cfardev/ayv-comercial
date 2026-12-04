import { Transform, type TransformFnParams } from "class-transformer";
import {
	IsEmail,
	IsEnum,
	IsNotEmpty,
	IsOptional,
	IsString,
	Matches,
	MaxLength,
	MinLength,
} from "class-validator";
import { UserRole } from "../../../../generated/prisma/client.js";

export const trim = ({ value }: TransformFnParams) =>
	typeof value === "string" ? value.trim() : value;

/** Usernames are stored lower case; mobile keyboards capitalize the first letter. */
export const toUsername = ({ value }: TransformFnParams) =>
	typeof value === "string" ? value.trim().toLowerCase() : value;

/** An empty email means "no email": stored as null, which the unique index allows repeatedly. */
export const toEmail = ({ value }: TransformFnParams) =>
	typeof value === "string" ? value.trim() || null : value;

export const USERNAME_PATTERN = /^[a-z0-9._]{3,30}$/;
export const USERNAME_MESSAGE =
	"El usuario debe tener de 3 a 30 caracteres: minúsculas, números, punto o guion bajo";
export const ROLE_MESSAGE =
	"El rol debe ser ADMIN, SELLER, INVENTORY o BILLING";
export const PASSWORD_MIN_MESSAGE =
	"La contraseña debe tener al menos 8 caracteres";
// bcrypt ignores everything after 72 bytes.
export const PASSWORD_MAX_MESSAGE =
	"La contraseña no puede tener más de 72 caracteres";

export class CreateUserDto {
	@Transform(trim)
	@IsString()
	@IsNotEmpty({ message: "El nombre es obligatorio" })
	@MaxLength(150)
	fullName!: string;

	@Transform(toUsername)
	@IsString()
	@Matches(USERNAME_PATTERN, { message: USERNAME_MESSAGE })
	username!: string;

	@IsOptional()
	@Transform(toEmail)
	@IsEmail({}, { message: "Correo electrónico inválido" })
	@MaxLength(150)
	email?: string | null;

	@IsString()
	@MinLength(8, { message: PASSWORD_MIN_MESSAGE })
	@MaxLength(72, { message: PASSWORD_MAX_MESSAGE })
	password!: string;

	@IsEnum(UserRole, { message: ROLE_MESSAGE })
	role!: UserRole;
}
