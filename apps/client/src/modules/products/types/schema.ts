import { z } from "zod";

const productImageSchema = z.object({
	url: z.string().url("URL inválida"),
	fileKey: z.string().optional(),
	sortOrder: z.number().int().min(0).default(0),
});

/**
 * Cost and price are validated on create only; when editing they stay at the
 * loaded values and the update payload leaves them out. A price below cost is
 * a warning in the form, not an error.
 */
export const productFormSchema = z
	.object({
		barcode: z
			.string()
			.trim()
			.min(1, "El código de barras es obligatorio")
			.max(50, "Máximo 50 caracteres"),
		name: z
			.string()
			.trim()
			.min(1, "El nombre es obligatorio")
			.max(200, "Máximo 200 caracteres"),
		features: z.string().max(2000, "Máximo 2000 caracteres").optional(),
		cost: z.coerce.number().min(0, "El costo no puede ser negativo"),
		price: z.coerce.number().min(0, "El precio no puede ser negativo"),
		warrantyMonths: z.coerce
			.number()
			.int("Usa meses enteros")
			.min(0, "No puede ser negativa")
			.max(120, "Máximo 120 meses"),
		brandMode: z.enum(["existing", "new"]),
		brandId: z.string(),
		newBrandName: z.string(),
		images: z.array(productImageSchema).min(1, "Agrega al menos una imagen"),
	})
	.superRefine((data, ctx) => {
		if (data.brandMode === "existing") {
			if (!data.brandId.trim()) {
				ctx.addIssue({
					code: z.ZodIssueCode.custom,
					path: ["brandId"],
					message: "Selecciona una marca existente",
				});
			}
		} else {
			const trimmed = data.newBrandName.trim();
			if (!trimmed) {
				ctx.addIssue({
					code: z.ZodIssueCode.custom,
					path: ["newBrandName"],
					message: "Escribe el nombre de la nueva marca",
				});
			} else if (trimmed.length > 120) {
				ctx.addIssue({
					code: z.ZodIssueCode.custom,
					path: ["newBrandName"],
					message: "Máximo 120 caracteres",
				});
			}
		}
	});

export type ProductFormValues = z.infer<typeof productFormSchema>;
