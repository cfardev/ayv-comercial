import { z } from "zod";
import type { CustomerPayload } from "./api.js";

// Same rules as the API; the API also normalizes (dashes, upper case).
const ID_CARD_PATTERN = /^\d{3}-?\d{6}-?\d{4}[A-Za-z]$/;
const RUC_PATTERN = /^[A-Za-z0-9]{14}$/;

export const customerFormSchema = z
	.object({
		type: z.enum(["INDIVIDUAL", "COMPANY"]),
		name: z
			.string()
			.trim()
			.min(1, "El nombre es obligatorio")
			.max(150, "Máximo 150 caracteres"),
		idCard: z.string().trim(),
		ruc: z.string().trim(),
		phone: z
			.string()
			.trim()
			.min(1, "El teléfono es obligatorio")
			.max(30, "Máximo 30 caracteres"),
		address: z.string().trim().max(255, "Máximo 255 caracteres"),
	})
	.superRefine((data, ctx) => {
		if (data.type === "COMPANY") {
			if (!data.ruc) {
				ctx.addIssue({
					code: "custom",
					message: "El RUC es obligatorio para empresas",
					path: ["ruc"],
				});
			} else if (!RUC_PATTERN.test(data.ruc)) {
				ctx.addIssue({
					code: "custom",
					message: "El RUC debe tener 14 caracteres alfanuméricos",
					path: ["ruc"],
				});
			}
			return;
		}

		if (data.idCard && !ID_CARD_PATTERN.test(data.idCard)) {
			ctx.addIssue({
				code: "custom",
				message: "La cédula debe tener el formato 000-000000-0000X",
				path: ["idCard"],
			});
		}
	});

export type CustomerFormValues = z.infer<typeof customerFormSchema>;

/** Sends only the identity field of the chosen type. */
export function toCustomerPayload(values: CustomerFormValues): CustomerPayload {
	return {
		type: values.type,
		name: values.name,
		idCard: values.type === "INDIVIDUAL" ? values.idCard || null : null,
		ruc: values.type === "COMPANY" ? values.ruc || null : null,
		phone: values.phone,
		address: values.address || null,
	};
}
