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
import type { User } from "../types/api.js";
import {
	type ResetPasswordForm,
	resetPasswordSchema,
} from "../types/schema.js";

interface ResetPasswordDialogProps {
	user: User | null;
	onOpenChange: (open: boolean) => void;
	onSubmit: (password: string) => void;
	errorMessage?: string | null;
	isLoading?: boolean;
}

// Mounted only while open, so the field starts empty every time.
function ResetPasswordFormBody({
	onSubmit,
	onCancel,
	errorMessage,
	isLoading,
}: Omit<ResetPasswordDialogProps, "user" | "onOpenChange"> & {
	onCancel: () => void;
}) {
	const form = useForm<ResetPasswordForm>({
		resolver: zodResolver(resetPasswordSchema),
		defaultValues: { password: "" },
	});
	const error = form.formState.errors.password?.message;

	return (
		<form
			onSubmit={form.handleSubmit(({ password }) => onSubmit(password))}
			className="space-y-4"
		>
			<div className="space-y-2">
				<Label htmlFor="reset-password">Nueva contraseña</Label>
				<Input
					id="reset-password"
					type="password"
					autoComplete="new-password"
					{...form.register("password")}
				/>
				{error ? <p className="text-sm text-destructive">{error}</p> : null}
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
					{isLoading ? "Guardando..." : "Restablecer contraseña"}
				</Button>
			</DialogFooter>
		</form>
	);
}

export function ResetPasswordDialog({
	user,
	onOpenChange,
	...formProps
}: ResetPasswordDialogProps) {
	return (
		<Dialog open={!!user} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-[425px]">
				<DialogHeader>
					<DialogTitle>Restablecer contraseña</DialogTitle>
					<DialogDescription>
						Escribe la nueva contraseña de {user?.fullName} ({user?.username}).
						Comunícasela para que pueda iniciar sesión.
					</DialogDescription>
				</DialogHeader>
				<ResetPasswordFormBody
					{...formProps}
					onCancel={() => onOpenChange(false)}
				/>
			</DialogContent>
		</Dialog>
	);
}
