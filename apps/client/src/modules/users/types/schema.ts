import { z } from "zod";
import { USER_ROLE_VALUES } from "@/lib/user-roles.js";
import type { CreateUserPayload } from "./api.js";

// Same rules as the API DTOs.
const passwordSchema = z
	.string()
	.min(8, "La contraseña debe tener al menos 8 caracteres")
	.max(72, "La contraseña no puede tener más de 72 caracteres");

/** One shape for both modes; on edit the password is ignored and never sent. */
export function userFormSchema(isEditing: boolean) {
	return z.object({
		fullName: z
			.string()
			.trim()
			.min(1, "El nombre es obligatorio")
			.max(150, "Máximo 150 caracteres"),
		username: z
			.string()
			.trim()
			.toLowerCase()
			.regex(
				/^[a-z0-9._]{3,30}$/,
				"El usuario debe tener de 3 a 30 caracteres: minúsculas, números, punto o guion bajo",
			),
		email: z
			.string()
			.trim()
			.max(150, "Máximo 150 caracteres")
			.refine(
				(value) => !value || z.email().safeParse(value).success,
				"Correo electrónico inválido",
			),
		password: isEditing ? z.string() : passwordSchema,
		role: z.enum(USER_ROLE_VALUES),
	});
}

export type UserFormInput = z.input<ReturnType<typeof userFormSchema>>;
export type UserFormValues = z.output<ReturnType<typeof userFormSchema>>;

export const resetPasswordSchema = z.object({ password: passwordSchema });
export type ResetPasswordForm = z.infer<typeof resetPasswordSchema>;

/** An empty email is sent as null ("no email"). */
export function toUserPayload(values: UserFormValues): CreateUserPayload {
	return { ...values, email: values.email || null };
}
