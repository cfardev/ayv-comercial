import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { uploadThingFetch } from "./uploadthing";

function headersOf(call: Parameters<typeof fetch>): Headers {
	return new Headers(call[1]?.headers);
}

function authHeaderOf(call: Parameters<typeof fetch>): string | null {
	return headersOf(call).get("Authorization");
}

describe("uploadThingFetch", () => {
	const fetchMock = vi.fn(
		async (..._args: Parameters<typeof fetch>) => new Response("{}"),
	);

	beforeEach(() => {
		vi.stubGlobal("fetch", fetchMock);
		localStorage.setItem("auth", JSON.stringify({ accessToken: "jwt" }));
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		fetchMock.mockClear();
		localStorage.clear();
	});

	it("adds the token to our /api/uploadthing route", async () => {
		await uploadThingFetch(
			`${window.location.origin}/api/uploadthing?slug=productImages`,
		);
		expect(authHeaderOf(fetchMock.mock.calls[0])).toBe("Bearer jwt");
	});

	it("keeps the headers UploadThing already set", async () => {
		await uploadThingFetch("/api/uploadthing", {
			method: "POST",
			headers: new Headers({ "x-uploadthing-version": "7" }),
		});
		const headers = headersOf(fetchMock.mock.calls[0]);
		expect(headers.get("x-uploadthing-version")).toBe("7");
		expect(headers.get("Authorization")).toBe("Bearer jwt");
	});

	it("never sends the token to UploadThing's servers", async () => {
		await uploadThingFetch("https://sea1.ingest.uploadthing.com/abc", {
			method: "PUT",
		});
		await uploadThingFetch("https://evil.example/api/uploadthing");
		for (const call of fetchMock.mock.calls) {
			expect(authHeaderOf(call)).toBeNull();
		}
	});

	it("leaves other same-origin paths alone", async () => {
		await uploadThingFetch("/api/products");
		expect(authHeaderOf(fetchMock.mock.calls[0])).toBeNull();
	});
});
