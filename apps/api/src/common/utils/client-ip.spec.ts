import type { NextFunction, Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { useRealClientIp } from "./client-ip.js";

function run(headers: Record<string, string | string[]>, ip = "10.0.0.1") {
	const req = { headers, ip } as unknown as Request;
	const next = vi.fn() as unknown as NextFunction;
	useRealClientIp(req, {} as Response, next);
	expect(next).toHaveBeenCalledOnce();
	return req.ip;
}

describe("useRealClientIp: login throttle keys on the client, not a spoofable header", () => {
	it("uses X-Real-IP and ignores a client-sent X-Forwarded-For", () => {
		expect(
			run({ "x-real-ip": "203.0.113.7", "x-forwarded-for": "1.2.3.4" }),
		).toBe("203.0.113.7");
	});

	it("keeps the socket address when X-Real-IP is missing (local dev)", () => {
		expect(run({ "x-forwarded-for": "1.2.3.4" })).toBe("10.0.0.1");
	});
});
