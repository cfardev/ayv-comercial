import { z } from "zod";

/** Quantity and cost stay strings in the form; `buildEntryPayload` converts them. */
export const entryLineSchema = z.object({
	productId: z.string().min(1, "Selecciona un producto"),
	quantity: z
		.string()
		.trim()
		.regex(/^[1-9]\d*$/, "Cantidad entera de 1 o más"),
	unitCost: z
		.string()
		.trim()
		.regex(/^\d+(\.\d{1,2})?$/, "Costo de 0 o más, con hasta 2 decimales"),
});

export const entryFormSchema = z.object({
	supplierId: z.string().min(1, "Selecciona un proveedor"),
	warehouseId: z.string().min(1, "Selecciona una bodega"),
	entryDate: z.string().min(1, "Indica la fecha de entrada"),
	notes: z.string().max(500, "Máximo 500 caracteres"),
	items: z
		.array(entryLineSchema)
		.min(1, "Agrega al menos un producto")
		.superRefine((items, ctx) => {
			const seen = new Set<string>();
			items.forEach((item, index) => {
				if (!item.productId) return;
				if (seen.has(item.productId)) {
					ctx.addIssue({
						code: "custom",
						path: [index, "productId"],
						message: "Este producto ya está en otra línea",
					});
				}
				seen.add(item.productId);
			});
		}),
});

export type EntryFormValues = z.infer<typeof entryFormSchema>;
export type EntryLineValues = z.infer<typeof entryLineSchema>;
