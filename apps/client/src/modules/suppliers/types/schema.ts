import { z } from "zod";

export const supplierFormSchema = z.object({
	name: z
		.string()
		.trim()
		.min(1, "El nombre es obligatorio")
		.max(100, "Máximo 100 caracteres"),
	// The API strips spaces and hyphens and uppercases; here we only check the result.
	ruc: z
		.string()
		.refine(
			(value) => /^[A-Za-z0-9]{14}$/.test(value.replace(/[\s-]/g, "")),
			"El RUC debe tener 14 caracteres alfanuméricos",
		),
	contactName: z.string().max(100, "Máximo 100 caracteres"),
	phone: z.string().max(30, "Máximo 30 caracteres"),
	email: z
		.string()
		.trim()
		.max(255, "Máximo 255 caracteres")
		.email("Correo inválido")
		.or(z.literal("")),
	address: z.string().max(255, "Máximo 255 caracteres"),
});

export type SupplierFormValues = z.infer<typeof supplierFormSchema>;
