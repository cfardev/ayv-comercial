import { Transform } from "class-transformer";
import {
	IsEmail,
	IsEnum,
	IsNotEmpty,
	IsOptional,
	IsString,
	Matches,
	MaxLength,
} from "class-validator";
import { UserRole } from "../../../../generated/prisma/client.js";
import {
	ROLE_MESSAGE,
	toEmail,
	toUsername,
	trim,
	USERNAME_MESSAGE,
	USERNAME_PATTERN,
} from "./create-user.dto.js";

// No password here: it changes only through POST /users/:id/reset-password.
export class UpdateUserDto {
	@IsOptional()
	@Transform(trim)
	@IsString()
	@IsNotEmpty({ message: "El nombre es obligatorio" })
	@MaxLength(150)
	fullName?: string;

	@IsOptional()
	@Transform(toUsername)
	@IsString()
	@Matches(USERNAME_PATTERN, { message: USERNAME_MESSAGE })
	username?: string;

	@IsOptional()
	@Transform(toEmail)
	@IsEmail({}, { message: "Correo electrónico inválido" })
	@MaxLength(150)
	email?: string | null;

	@IsOptional()
	@IsEnum(UserRole, { message: ROLE_MESSAGE })
	role?: UserRole;
}
