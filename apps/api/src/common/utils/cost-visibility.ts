import type { UserRole } from "../../../generated/prisma/client.js";
import {
	PERMISSION_KEYS,
	type PermissionKey,
} from "../../auth/permissions/permission-keys.js";
import { getPermissionsForRole } from "../../auth/permissions/role-permissions.map.js";

/** Purchase-cost fields the API must not return without permission (RNF-4, RNF-5). */
const COST_FIELDS = ["cost", "unitCost"] as const;

type CostField = (typeof COST_FIELDS)[number];

export type WithoutCost<T> = Omit<T, CostField>;

/**
 * Whether the role may see cost fields. Defaults to `products:view-cost`;
 * inventory entries pass `inventory-entries:cost-history`.
 */
export function canViewCost(
	role: string | undefined,
	permission: PermissionKey = PERMISSION_KEYS.PRODUCTS_VIEW_COST,
): boolean {
	return role
		? getPermissionsForRole(role as UserRole).includes(permission)
		: false;
}

function omitCost<T extends object>(item: T): WithoutCost<T> {
	const copy: Partial<T> = { ...item };
	for (const field of COST_FIELDS) {
		delete copy[field as keyof T];
	}
	return copy as WithoutCost<T>;
}

/** Shallow copy of an object, or of each item of a list, without the cost fields. */
export function stripCost<T extends object>(data: T[]): WithoutCost<T>[];
export function stripCost<T extends object>(data: T): WithoutCost<T>;
export function stripCost<T extends object>(
	data: T | T[],
): WithoutCost<T> | WithoutCost<T>[] {
	return Array.isArray(data) ? data.map(omitCost) : omitCost(data);
}
