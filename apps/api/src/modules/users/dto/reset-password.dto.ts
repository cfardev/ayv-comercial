import { IsString, MaxLength, MinLength } from "class-validator";
import {
	PASSWORD_MAX_MESSAGE,
	PASSWORD_MIN_MESSAGE,
} from "./create-user.dto.js";

export class ResetPasswordDto {
	@IsString()
	@MinLength(8, { message: PASSWORD_MIN_MESSAGE })
	@MaxLength(72, { message: PASSWORD_MAX_MESSAGE })
	password!: string;
}
