import type { MovementType } from "../../../../generated/prisma/client.js";

export class InventoryMovementEntity {
	id!: string;
	productId!: string;
	productCode!: string;
	productName!: string;
	type!: MovementType;
	quantity!: number;
	previousQuantity!: number;
	newQuantity!: number;
	referenceId!: string;
	referenceType!: string;
	userId!: string;
	userFullName!: string;
	createdAt!: Date;
}
