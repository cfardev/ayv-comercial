import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth-context";
import type { LoginForm } from "../types/schema.js";
import { loginSchema } from "../types/schema.js";

export function LoginFormComponent() {
	const { login } = useAuth();
	const navigate = useNavigate();
	const {
		register,
		handleSubmit,
		formState: { errors, isSubmitting },
		setError,
	} = useForm<LoginForm>({
		resolver: zodResolver(loginSchema),
	});

	async function onSubmit(data: LoginForm) {
		try {
			await login(data.username, data.password);
			navigate("/", { replace: true });
		} catch (err) {
			const message =
				err instanceof Error ? err.message : "No se pudo iniciar sesión";
			setError("root", { message });
		}
	}

	return (
		<form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
			<div className="space-y-2">
				<label htmlFor="username" className="text-sm font-medium leading-none">
					Usuario
				</label>
				<Input
					id="username"
					type="text"
					autoComplete="username"
					autoCapitalize="none"
					autoCorrect="off"
					spellCheck={false}
					aria-invalid={!!errors.username}
					{...register("username")}
				/>
				{errors.username && (
					<p className="text-xs text-destructive">{errors.username.message}</p>
				)}
			</div>

			<div className="space-y-2">
				<label htmlFor="password" className="text-sm font-medium leading-none">
					Contraseña
				</label>
				<Input
					id="password"
					type="password"
					placeholder="••••••••"
					autoComplete="current-password"
					aria-invalid={!!errors.password}
					{...register("password")}
				/>
				{errors.password && (
					<p className="text-xs text-destructive">{errors.password.message}</p>
				)}
			</div>

			{errors.root && (
				<div
					role="alert"
					className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive"
				>
					{errors.root.message}
				</div>
			)}

			<Button type="submit" className="w-full" disabled={isSubmitting}>
				{isSubmitting ? "Iniciando..." : "Iniciar sesión"}
			</Button>
		</form>
	);
}
