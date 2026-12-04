import type { NextFunction, Request, Response } from "express";

/**
 * Railway's edge sets `X-Real-IP` to the client address but forwards the client's own
 * `X-Forwarded-For` untouched, so `trust proxy` would let anyone pick their `req.ip`
 * (and dodge the login throttle). Use `X-Real-IP` as `req.ip` when present.
 */
export function useRealClientIp(
	req: Request,
	_res: Response,
	next: NextFunction,
) {
	const header = req.headers["x-real-ip"];
	const realIp = (Array.isArray(header) ? header[0] : header)?.trim();
	if (realIp) {
		Object.defineProperty(req, "ip", { value: realIp, configurable: true });
	}
	next();
}
