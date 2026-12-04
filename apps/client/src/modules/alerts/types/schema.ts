import { z } from "zod";

export const thresholdFormSchema = z.object({
	productId: z.string().min(1, "Selecciona un producto"),
	// A string first, so an empty field is an error instead of 0 (which turns the alert off).
	lowStockThreshold: z
		.string()
		.trim()
		.min(1, "Escribe el umbral")
		.pipe(
			z.coerce
				.number<string>({ error: "Escribe un número" })
				.int("Usa un número entero")
				.min(0, "No puede ser negativo")
				.max(100_000, "Máximo 100 000"),
		),
});

export type ThresholdFormInput = z.input<typeof thresholdFormSchema>;
export type ThresholdFormValues = z.output<typeof thresholdFormSchema>;
