/** Must match Prisma enum `UserRole` in `apps/api/prisma/schema.prisma`. */
export const USER_ROLE_VALUES = [
	"ADMIN",
	"SELLER",
	"INVENTORY",
	"BILLING",
] as const;

export type UserRole = (typeof USER_ROLE_VALUES)[number];

export const USER_ROLE_OPTIONS: { value: UserRole; label: string }[] = [
	{ value: "ADMIN", label: "Administrador" },
	{ value: "SELLER", label: "Vendedor" },
	{ value: "INVENTORY", label: "Encargado de inventario" },
	{ value: "BILLING", label: "Facturador" },
];
