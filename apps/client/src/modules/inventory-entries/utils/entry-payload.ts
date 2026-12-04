import type { CreateInventoryEntryPayload } from "../types/api.js";
import type { EntryFormValues, EntryLineValues } from "../types/schema.js";

/** Today as `YYYY-MM-DD` in the browser's time zone (value of a date input). */
export function todayInputValue(): string {
	return new Date().toLocaleDateString("en-CA");
}

/** Sum of quantity × unit cost, in cents so the total stays exact. Incomplete lines count as 0. */
export function entryTotal(
	items: Pick<EntryLineValues, "quantity" | "unitCost">[],
): number {
	const cents = items.reduce((sum, item) => {
		const quantity = Math.trunc(Number(item.quantity));
		const unitCents = Math.round(Number(item.unitCost) * 100);
		return Number.isFinite(quantity) && Number.isFinite(unitCents)
			? sum + quantity * unitCents
			: sum;
	}, 0);
	return cents / 100;
}

export function buildEntryPayload(
	values: EntryFormValues,
): CreateInventoryEntryPayload {
	const notes = values.notes.trim();
	return {
		supplierId: values.supplierId,
		warehouseId: values.warehouseId,
		// Local noon, so the calendar day survives the conversion to UTC.
		entryDate: new Date(`${values.entryDate}T12:00:00`).toISOString(),
		...(notes ? { notes } : {}),
		items: values.items.map((item) => ({
			productId: item.productId,
			quantity: Number(item.quantity),
			unitCost: Number(item.unitCost),
		})),
	};
}
