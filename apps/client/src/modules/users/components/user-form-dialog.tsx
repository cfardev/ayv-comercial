import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { USER_ROLE_OPTIONS, type UserRole } from "@/lib/user-roles.js";
import type { User } from "../types/api.js";
import {
	type UserFormInput,
	type UserFormValues,
	userFormSchema,
} from "../types/schema.js";

interface UserFormDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** Present when editing. */
	user?: User | null;
	onSubmit: (values: UserFormValues) => void;
	/** API error, e.g. the 409 for a username already taken. */
	errorMessage?: string | null;
	isLoading?: boolean;
}

function FieldError({ message }: { message?: string }) {
	return message ? <p className="text-sm text-destructive">{message}</p> : null;
}

// Mounted only while the dialog is open, so every opening starts from the user's current data.
function UserForm({
	user,
	onSubmit,
	onCancel,
	errorMessage,
	isLoading,
}: Omit<UserFormDialogProps, "open" | "onOpenChange"> & {
	onCancel: () => void;
}) {
	const isEditing = !!user;
	const form = useForm<UserFormInput, unknown, UserFormValues>({
		resolver: zodResolver(userFormSchema(isEditing)),
		defaultValues: {
			fullName: user?.fullName ?? "",
			username: user?.username ?? "",
			email: user?.email ?? "",
			password: "",
			role: user?.role.slug ?? "SELLER",
		},
	});
	const { errors } = form.formState;

	return (
		<form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
			<div className="space-y-2">
				<Label htmlFor="user-full-name">Nombre completo</Label>
				<Input
					id="user-full-name"
					placeholder="Juan Pérez"
					{...form.register("fullName")}
				/>
				<FieldError message={errors.fullName?.message} />
			</div>

			<div className="space-y-2">
				<Label htmlFor="user-username">Usuario</Label>
				<Input
					id="user-username"
					placeholder="juan.perez"
					autoCapitalize="none"
					autoCorrect="off"
					spellCheck={false}
					{...form.register("username")}
				/>
				<FieldError message={errors.username?.message} />
			</div>

			<div className="space-y-2">
				<Label htmlFor="user-email">Correo (opcional)</Label>
				<Input
					id="user-email"
					type="email"
					placeholder="juan@ejemplo.com"
					{...form.register("email")}
				/>
				<FieldError message={errors.email?.message} />
			</div>

			{isEditing ? null : (
				<div className="space-y-2">
					<Label htmlFor="user-password">Contraseña inicial</Label>
					<Input
						id="user-password"
						type="password"
						autoComplete="new-password"
						{...form.register("password")}
					/>
					<FieldError message={errors.password?.message} />
				</div>
			)}

			<div className="space-y-2">
				<Label htmlFor="user-role">Rol</Label>
				<Select
					value={form.watch("role")}
					onValueChange={(value) =>
						form.setValue("role", value as UserRole, { shouldValidate: true })
					}
				>
					<SelectTrigger id="user-role" className="w-full cursor-pointer">
						<SelectValue placeholder="Seleccionar rol" />
					</SelectTrigger>
					<SelectContent>
						{USER_ROLE_OPTIONS.map((option) => (
							<SelectItem
								key={option.value}
								value={option.value}
								className="cursor-pointer"
							>
								{option.label}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				<FieldError message={errors.role?.message} />
			</div>

			{errorMessage ? (
				<div
					role="alert"
					className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive"
				>
					{errorMessage}
				</div>
			) : null}

			<DialogFooter>
				<Button
					type="button"
					variant="outline"
					className="cursor-pointer"
					onClick={onCancel}
				>
					Cancelar
				</Button>
				<Button type="submit" className="cursor-pointer" disabled={isLoading}>
					{isLoading
						? "Guardando..."
						: isEditing
							? "Guardar cambios"
							: "Crear usuario"}
				</Button>
			</DialogFooter>
		</form>
	);
}

export function UserFormDialog({
	open,
	onOpenChange,
	...formProps
}: UserFormDialogProps) {
	const isEditing = !!formProps.user;

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[425px]">
				<DialogHeader>
					<DialogTitle>
						{isEditing ? "Editar usuario" : "Nuevo usuario"}
					</DialogTitle>
					<DialogDescription>
						{isEditing
							? "Modifica los datos del usuario. La contraseña se cambia con «Restablecer contraseña»."
							: "Completa los datos para registrar un nuevo usuario."}
					</DialogDescription>
				</DialogHeader>
				<UserForm {...formProps} onCancel={() => onOpenChange(false)} />
			</DialogContent>
		</Dialog>
	);
}
