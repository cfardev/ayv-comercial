import { describe, expect, it } from "vitest";
import { isUploadThingHookRequest } from "./is-uploadthing-hook-request.js";

const hook = (originalUrl: string, value: string | undefined = "callback") => ({
	headers: { "uploadthing-hook": value },
	originalUrl,
});

describe("isUploadThingHookRequest", () => {
	it("skips the guards for UploadThing callbacks on its own route", () => {
		expect(isUploadThingHookRequest(hook("/api/uploadthing"))).toBe(true);
		expect(
			isUploadThingHookRequest(hook("/api/uploadthing?slug=productImage")),
		).toBe(true);
		expect(isUploadThingHookRequest(hook("/api/uploadthing/x", "error"))).toBe(
			true,
		);
	});

	it("RNF-4: the hook header does not open any other endpoint without a token", () => {
		expect(isUploadThingHookRequest(hook("/api/users"))).toBe(false);
		expect(isUploadThingHookRequest(hook("/api/reports/roi-by-entry"))).toBe(
			false,
		);
		expect(isUploadThingHookRequest(hook("/api/uploadthingx"))).toBe(false);
	});

	it("needs a known hook value", () => {
		expect(
			isUploadThingHookRequest({
				headers: {},
				originalUrl: "/api/uploadthing",
			}),
		).toBe(false);
		expect(isUploadThingHookRequest(hook("/api/uploadthing", "other"))).toBe(
			false,
		);
	});
});
