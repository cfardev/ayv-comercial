import { z } from "zod";

/** BR-SAL-06: the reason is required; same limits as the API (5–300 after trimming). */
export const rejectSaleSchema = z.object({
	reason: z
		.string()
		.trim()
		.min(5, "Escribe al menos 5 caracteres")
		.max(300, "Máximo 300 caracteres"),
});

export type RejectSaleValues = z.infer<typeof rejectSaleSchema>;
