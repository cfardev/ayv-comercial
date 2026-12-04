import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { UserRole } from "../../../generated/prisma/client.js";
import { ALL_PERMISSION_VALUES } from "./permission-keys.js";
import { getPermissionsForRole } from "./role-permissions.map.js";

const { ADMIN, SELLER, INVENTORY, BILLING } = UserRole;

/** Rows copied from the matrix in specs/spec/02-roles-permissions.md. */
const MATRIX: [string, UserRole[]][] = [
	["users:read/create/update/deactivate/reactivate/reset-password", [ADMIN]],
	[
		"customers:read/create/update/deactivate/reactivate",
		[ADMIN, SELLER, BILLING],
	],
	["suppliers:read/create/update/deactivate/reactivate", [ADMIN, INVENTORY]],
	["brands:read/create/update/deactivate/reactivate", [ADMIN, INVENTORY]],
	["products:read", [ADMIN, SELLER, INVENTORY, BILLING]],
	["products:create/update/deactivate/reactivate/upload", [ADMIN, INVENTORY]],
	["products:pricing", [ADMIN]],
	["products:threshold", [ADMIN]],
	["products:view-cost", [ADMIN]],
	["stock:read", [ADMIN, SELLER, INVENTORY]],
	["inventory-entries:read/create", [ADMIN, INVENTORY]],
	["inventory-entries:cost-history", [ADMIN]],
	["inventory-movements:read", [ADMIN, INVENTORY]],
	["sales:create", [ADMIN, SELLER]],
	["sales:read-own", [ADMIN, SELLER]],
	["sales:read-all", [ADMIN]],
	["sales:authorize", [ADMIN]],
	["invoices:read/create", [ADMIN, BILLING]],
	["alerts:read", [ADMIN, INVENTORY]],
	["reports:read", [ADMIN]],
];

// TODO(T-005): drop once the user hard-delete endpoint is removed.
const LEGACY_ADMIN_ONLY = ["users:delete"];

/** "users:read/create" -> ["users:read", "users:create"] */
function expandRow(row: string): string[] {
	const [resource, actions] = row.split(":");
	return actions.split("/").map((action) => `${resource}:${action}`);
}

function expectedFor(role: UserRole): string[] {
	const fromMatrix = MATRIX.filter(([, roles]) => roles.includes(role)).flatMap(
		([row]) => expandRow(row),
	);
	return role === ADMIN ? [...fromMatrix, ...LEGACY_ADMIN_ONLY] : fromMatrix;
}

describe("role permissions matrix (02-roles-permissions.md)", () => {
	it.each([
		ADMIN,
		SELLER,
		INVENTORY,
		BILLING,
	])("%s gets exactly its column of the matrix", (role) => {
		expect([...getPermissionsForRole(role)].sort()).toEqual(
			expectedFor(role).sort(),
		);
	});

	it("ADMIN receives every permission key", () => {
		expect([...getPermissionsForRole(ADMIN)].sort()).toEqual(
			[...ALL_PERMISSION_VALUES].sort(),
		);
	});

	it("client mirror declares the same permission keys as the API", () => {
		const clientSource = readFileSync(
			new URL("../../../../client/src/lib/permission-keys.ts", import.meta.url),
			"utf8",
		);
		const clientKeys = [...clientSource.matchAll(/"([a-z-]+:[a-z-]+)"/g)].map(
			(match) => match[1],
		);
		expect(clientKeys.sort()).toEqual([...ALL_PERMISSION_VALUES].sort());
	});
});
