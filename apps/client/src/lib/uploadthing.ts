import { generateReactHelpers } from "@uploadthing/react";
import { getAccessToken } from "@/lib/auth-fetch.js";

export const UPLOADTHING_API_URL = "/api/uploadthing";

// UploadThing calls this fetch for our route config/presign API and also for its own
// servers; the JWT must only ever reach our same-origin /api/uploadthing.
export function uploadThingFetch(
	input: RequestInfo | URL,
	init?: RequestInit,
): Promise<Response> {
	const target = new URL(
		input instanceof Request ? input.url : input,
		window.location.origin,
	);
	const token = getAccessToken();
	if (
		!token ||
		target.origin !== window.location.origin ||
		target.pathname !== UPLOADTHING_API_URL
	) {
		return fetch(input, init);
	}
	const headers = new Headers(init?.headers);
	headers.set("Authorization", `Bearer ${token}`);
	return fetch(input, { ...init, headers });
}

export const { useUploadThing, uploadFiles } = generateReactHelpers({
	url: UPLOADTHING_API_URL,
	fetch: uploadThingFetch,
});
