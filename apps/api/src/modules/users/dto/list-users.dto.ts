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
import { UserRole } from "../../../../generated/prisma/client.js";
import { ROLE_MESSAGE } from "./create-user.dto.js";

export class ListUsersDto {
	@IsOptional()
	@IsString()
	@MaxLength(200)
	search?: string;

	@IsOptional()
	@IsEnum(UserRole, { message: ROLE_MESSAGE })
	role?: UserRole;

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
