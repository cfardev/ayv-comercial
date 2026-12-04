import { Injectable } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import type { Request } from "express";
import { Strategy } from "passport-local";
// biome-ignore lint/style/useImportType: required as runtime DI token metadata.
import { AuthService } from "../auth.service.js";

@Injectable()
export class LocalStrategy extends PassportStrategy(Strategy) {
	constructor(private readonly authService: AuthService) {
		super({
			usernameField: "username",
			passwordField: "password",
			passReqToCallback: true,
		});
	}

	async validate(req: Request, username: string, password: string) {
		return this.authService.validateUser(
			username,
			password,
			req.ip ?? "unknown",
		);
	}
}
