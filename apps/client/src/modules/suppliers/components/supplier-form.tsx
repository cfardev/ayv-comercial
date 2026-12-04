import { zodResolver } from "@hookform/resolvers/zod";
import type { ComponentPropsWithoutRef } from "react";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { CreateSupplierPayload, Supplier } from "../types/api.js";
import {
	type SupplierFormValues,
	supplierFormSchema,
} from "../types/schema.js";

function PageFormFooter(props: ComponentPropsWithoutRef<"div">) {
	return (
		<div
			className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end"
			{...props}
		/>
	);
}

export type SupplierFormSubmitData = CreateSupplierPayload;

function blankToNull(value: string): string | null {
	const trimmed = value.trim();
	return trimmed.length > 0 ? trimmed : null;
}

export interface SupplierFormProps {
	active: boolean;
	supplier?: Supplier | null;
	onSubmit: (data: SupplierFormSubmitData) => void;
	onCancel: () => void;
	errorMessage?: string | null;
	isLoading?: boolean;
	idPrefix?: string;
}

export function SupplierForm({
	active,
	supplier,
	onSubmit,
	onCancel,
	errorMessage,
	isLoading,
	idPrefix = "supplier-form",
}: SupplierFormProps) {
	const isEditing = !!supplier;

	const form = useForm<SupplierFormValues>({
		resolver: zodResolver(supplierFormSchema),
		defaultValues: {
			name: "",
			ruc: "",
			contactName: "",
			phone: "",
			email: "",
			address: "",
		},
	});

	useEffect(() => {
		if (active) {
			form.reset({
				name: supplier?.name ?? "",
				ruc: supplier?.ruc ?? "",
				contactName: supplier?.contactName ?? "",
				phone: supplier?.phone ?? "",
				email: supplier?.email ?? "",
				address: supplier?.address ?? "",
			});
		}
	}, [active, supplier, form]);

	useEffect(() => {
		if (errorMessage) {
			form.setError("root", { message: errorMessage });
		}
	}, [errorMessage, form]);

	function handleSubmit(values: SupplierFormValues) {
		form.clearErrors("root");
		onSubmit({
			name: values.name,
			ruc: values.ruc,
			contactName: blankToNull(values.contactName),
			phone: blankToNull(values.phone),
			email: blankToNull(values.email),
			address: blankToNull(values.address),
		});
	}

	return (
		<form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
			<div className="grid gap-4 sm:grid-cols-2">
				<div className="space-y-2">
					<Label htmlFor={`${idPrefix}-name`}>
						Nombre o razón social <span className="text-destructive">*</span>
					</Label>
					<Input
						id={`${idPrefix}-name`}
						placeholder="Ej. Distribuidora Andina S.A."
						{...form.register("name")}
					/>
					{form.formState.errors.name ? (
						<p className="text-sm text-destructive">
							{form.formState.errors.name.message}
						</p>
					) : null}
				</div>

				<div className="space-y-2">
					<Label htmlFor={`${idPrefix}-ruc`}>
						RUC <span className="text-destructive">*</span>
					</Label>
					<Input
						id={`${idPrefix}-ruc`}
						placeholder="Ej. J0310000000001"
						maxLength={20}
						className="uppercase"
						{...form.register("ruc")}
					/>
					{form.formState.errors.ruc ? (
						<p className="text-sm text-destructive">
							{form.formState.errors.ruc.message}
						</p>
					) : null}
				</div>

				<div className="space-y-2">
					<Label htmlFor={`${idPrefix}-contact-name`}>
						Persona de contacto
					</Label>
					<Input
						id={`${idPrefix}-contact-name`}
						placeholder="Ej. Ana Pérez"
						{...form.register("contactName")}
					/>
					{form.formState.errors.contactName ? (
						<p className="text-sm text-destructive">
							{form.formState.errors.contactName.message}
						</p>
					) : null}
				</div>

				<div className="space-y-2">
					<Label htmlFor={`${idPrefix}-phone`}>Teléfono</Label>
					<Input
						id={`${idPrefix}-phone`}
						type="tel"
						placeholder="Ej. 2222-3333"
						{...form.register("phone")}
					/>
					{form.formState.errors.phone ? (
						<p className="text-sm text-destructive">
							{form.formState.errors.phone.message}
						</p>
					) : null}
				</div>
			</div>

			<div className="space-y-2">
				<Label htmlFor={`${idPrefix}-email`}>Correo electrónico</Label>
				<Input
					id={`${idPrefix}-email`}
					type="email"
					placeholder="contacto@proveedor.com"
					{...form.register("email")}
				/>
				{form.formState.errors.email ? (
					<p className="text-sm text-destructive">
						{form.formState.errors.email.message}
					</p>
				) : null}
			</div>

			<div className="space-y-2">
				<Label htmlFor={`${idPrefix}-address`}>Dirección</Label>
				<Textarea
					id={`${idPrefix}-address`}
					placeholder="Dirección fiscal o comercial"
					rows={3}
					{...form.register("address")}
				/>
				{form.formState.errors.address ? (
					<p className="text-sm text-destructive">
						{form.formState.errors.address.message}
					</p>
				) : null}
			</div>

			{form.formState.errors.root ? (
				<div className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
					{form.formState.errors.root.message}
				</div>
			) : null}

			<PageFormFooter>
				<Button
					type="button"
					variant="outline"
					onClick={onCancel}
					className="cursor-pointer"
				>
					Cancelar
				</Button>
				<Button type="submit" disabled={isLoading} className="cursor-pointer">
					{isLoading
						? isEditing
							? "Guardando..."
							: "Creando..."
						: isEditing
							? "Guardar cambios"
							: "Crear proveedor"}
				</Button>
			</PageFormFooter>
		</form>
	);
}
