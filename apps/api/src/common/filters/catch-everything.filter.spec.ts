import type { ArgumentsHost } from "@nestjs/common";
import type { HttpAdapterHost } from "@nestjs/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "../../../generated/prisma/client.js";
import { CatchEverythingFilter } from "./catch-everything.filter.js";

function run(exception: unknown) {
	const reply = vi.fn();
	const adapterHost = {
		httpAdapter: { reply, getRequestUrl: () => "/api/products" },
	} as unknown as HttpAdapterHost;
	const host = {
		switchToHttp: () => ({
			getRequest: () => ({ method: "POST" }),
			getResponse: () => ({}),
		}),
	} as unknown as ArgumentsHost;
	new CatchEverythingFilter(adapterHost).catch(exception, host);
	const [, body, status] = reply.mock.calls[0];
	return { body, status };
}

const uniqueViolation = new Prisma.PrismaClientKnownRequestError(
	"Unique constraint failed on the fields: (`barcode`)",
	{ code: "P2002", clientVersion: "7" },
);

afterEach(() => {
	vi.unstubAllEnvs();
});

describe("CatchEverythingFilter", () => {
	it("BR-INV-06: a duplicate that slips past the service check answers 409, not 500", () => {
		const { body, status } = run(uniqueViolation);

		expect(status).toBe(409);
		expect(body.message).toBe("Ya existe un registro con esos datos.");
	});

	it("hides the internal message of an unexpected error in production", () => {
		vi.stubEnv("NODE_ENV", "production");

		const { body, status } = run(
			new TypeError("Cannot read properties of undefined (reading 'x')"),
		);

		expect(status).toBe(500);
		expect(body.message).toBe("Error interno del servidor");
		expect(JSON.stringify(body)).not.toContain("Cannot read");
	});

	it("keeps the message of an unexpected error outside production", () => {
		vi.stubEnv("NODE_ENV", "development");

		const { body } = run(new TypeError("boom"));

		expect(body.message).toBe("boom");
	});
});
