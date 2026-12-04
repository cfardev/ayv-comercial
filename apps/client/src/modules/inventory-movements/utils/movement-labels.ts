import type {
	InventoryMovement,
	MovementType,
	ReferenceType,
} from "../types/api.js";

export const MOVEMENT_TYPE_LABELS: Record<MovementType, string> = {
	ENTRY: "Entrada",
	EXIT: "Salida",
};

export const REFERENCE_TYPE_LABELS: Record<ReferenceType, string> = {
	INVENTORY_ENTRY: "Entrada",
	SALE: "Venta",
};

/** Screen that shows the entry or sale that wrote the movement. */
export function referencePath({
	referenceType,
	referenceId,
}: InventoryMovement): string {
	return referenceType === "SALE"
		? `/ventas/${referenceId}`
		: `/inventario/entradas/${referenceId}`;
}

export function formatMovementDate(value: string): string {
	return new Date(value).toLocaleString("es-AR");
}
