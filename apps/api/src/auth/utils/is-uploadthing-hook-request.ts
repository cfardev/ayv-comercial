const UPLOADTHING_ROUTE = "/api/uploadthing";

/**
 * UploadThing sends server-to-server POSTs with this header (no end-user JWT).
 * Auth is enforced via `x-uploadthing-signature` inside the UploadThing handler,
 * so the header only skips the guards on the UploadThing route: anywhere else it
 * would let anyone call the API without a token.
 */
export function isUploadThingHookRequest(req: {
	headers: Record<string, string | string[] | undefined>;
	originalUrl?: string;
	url?: string;
}): boolean {
	const raw = req.headers["uploadthing-hook"];
	const hook = Array.isArray(raw) ? raw[0] : raw;
	if (hook !== "callback" && hook !== "error") {
		return false;
	}
	const path = (req.originalUrl ?? req.url ?? "").split("?")[0];
	return path === UPLOADTHING_ROUTE || path.startsWith(`${UPLOADTHING_ROUTE}/`);
}
