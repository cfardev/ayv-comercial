import {
	Body,
	Controller,
	Get,
	HttpCode,
	HttpStatus,
	NotFoundException,
	Post,
	Req,
	UseGuards,
} from "@nestjs/common";
import { ThrottlerGuard } from "@nestjs/throttler";
import type { Request } from "express";
import type { User } from "../../generated/prisma/client.js";
import { USER_ROLE_LABELS } from "../common/constants/user-role-labels.js";
import { AuthService } from "./auth.service.js";
import { Public } from "./decorators/public.decorator.js";
import { LoginRequestDto } from "./dto/login-request.dto.js";
import type {
	LoginResponseDto,
	LoginResponseUserDto,
} from "./dto/login-response.dto.js";
import { LocalAuthGuard } from "./guards/local-auth.guard.js";

@Controller("auth")
export class AuthController {
	constructor(private readonly authService: AuthService) {}

	// Throttle first: one IP can't keep guessing passwords across many usernames (10 per minute).
	@Public()
	@UseGuards(ThrottlerGuard, LocalAuthGuard)
	@Post("login")
	@HttpCode(HttpStatus.OK)
	async login(
		@Body() _dto: LoginRequestDto,
		@Req() req: Request,
	): Promise<LoginResponseDto> {
		return this.authService.login(req.user as User, req.ip ?? "unknown");
	}

	@Get("me")
	async me(@Req() req: Request): Promise<LoginResponseUserDto> {
		const { userId } = req.user as { userId: string };
		const user = await this.authService.getMe(userId);
		if (!user) throw new NotFoundException("Usuario no encontrado");
		return user;
	}

	@Get("roles")
	getRoles(): { slug: string; name: string }[] {
		return Object.entries(USER_ROLE_LABELS).map(([slug, name]) => ({
			slug,
			name,
		}));
	}
}
