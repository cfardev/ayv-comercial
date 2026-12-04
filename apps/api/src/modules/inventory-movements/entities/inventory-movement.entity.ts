import type { MovementType } from "../../../../generated/prisma/client.js";

export class InventoryMovementEntity {
	id!: string;
	productId!: string;
	productCode!: string;
	productName!: string;
	warehouseId!: string;
	warehouseName!: string;
	type!: MovementType;
	quantity!: number;
	previousQuantity!: number;
	newQuantity!: number;
	referenceType!: "INVENTORY_ENTRY" | "SALE";
	referenceId!: string;
	userId!: string;
	userFullName!: string;
	createdAt!: Date;
}

export class MovementUserEntity {
	id!: string;
	fullName!: string;
}
