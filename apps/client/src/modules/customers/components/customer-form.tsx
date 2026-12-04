import { zodResolver } from "@hookform/resolvers/zod";
import type { ComponentPropsWithoutRef } from "react";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	CUSTOMER_TYPE_LABELS,
	type Customer,
	type CustomerPayload,
	type CustomerType,
} from "../types/api.js";
import {
	type CustomerFormValues,
	customerFormSchema,
	toCustomerPayload,
} from "../types/schema.js";

function PageFormFooter(props: ComponentPropsWithoutRef<"div">) {
	return (
		<div
			className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end"
			{...props}
		/>
	);
}

function FieldError({ message }: { message?: string }) {
	return message ? <p className="text-sm text-destructive">{message}</p> : null;
}

export interface CustomerFormProps {
	active: boolean;
	customer?: Customer | null;
	onSubmit: (data: CustomerPayload) => void;
	onCancel: () => void;
	errorMessage?: string | null;
	isLoading?: boolean;
	idPrefix?: string;
}

export function CustomerForm({
	active,
	customer,
	onSubmit,
	onCancel,
	errorMessage,
	isLoading,
	idPrefix = "customer-form",
}: CustomerFormProps) {
	const isEditing = !!customer;

	const form = useForm<CustomerFormValues>({
		resolver: zodResolver(customerFormSchema),
		defaultValues: {
			type: "INDIVIDUAL",
			name: "",
			idCard: "",
			ruc: "",
			phone: "",
			address: "",
		},
	});

	useEffect(() => {
		if (active) {
			form.reset({
				type: customer?.type ?? "INDIVIDUAL",
				name: customer?.name ?? "",
				idCard: customer?.idCard ?? "",
				ruc: customer?.ruc ?? "",
				phone: customer?.phone ?? "",
				address: customer?.address ?? "",
			});
		}
	}, [active, customer, form]);

	useEffect(() => {
		if (errorMessage) {
			form.setError("root", { message: errorMessage });
		}
	}, [errorMessage, form]);

	function handleSubmit(values: CustomerFormValues) {
		form.clearErrors("root");
		onSubmit(toCustomerPayload(values));
	}

	const type = form.watch("type");
	const isCompany = type === "COMPANY";
	const { errors } = form.formState;

	return (
		<form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
			<div className="grid gap-4 sm:grid-cols-2">
				<div className="space-y-2">
					<Label htmlFor={`${idPrefix}-type`}>
						Tipo de cliente <span className="text-destructive">*</span>
					</Label>
					<Select
						value={type}
						onValueChange={(value) => {
							// Radix reports "" when `form.reset` swaps the value under it (editing a company).
							if (!value) return;
							form.setValue("type", value as CustomerType);
							form.clearErrors(["idCard", "ruc"]);
						}}
					>
						<SelectTrigger
							id={`${idPrefix}-type`}
							className="w-full cursor-pointer"
						>
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{(["INDIVIDUAL", "COMPANY"] as const).map((value) => (
								<SelectItem
									key={value}
									value={value}
									className="cursor-pointer"
								>
									{CUSTOMER_TYPE_LABELS[value]}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</div>

				<div className="space-y-2">
					<Label htmlFor={`${idPrefix}-name`}>
						{isCompany ? "Razón social" : "Nombre completo"}{" "}
						<span className="text-destructive">*</span>
					</Label>
					<Input
						id={`${idPrefix}-name`}
						placeholder={
							isCompany ? "Ej. Distribuidora ABC S.A." : "Ej. Juan Pérez"
						}
						{...form.register("name")}
					/>
					<FieldError message={errors.name?.message} />
				</div>

				{isCompany ? (
					<div className="space-y-2">
						<Label htmlFor={`${idPrefix}-ruc`}>
							RUC <span className="text-destructive">*</span>
						</Label>
						<Input
							id={`${idPrefix}-ruc`}
							placeholder="Ej. J0310000000001"
							className="uppercase placeholder:normal-case"
							{...form.register("ruc")}
						/>
						<FieldError message={errors.ruc?.message} />
					</div>
				) : (
					<div className="space-y-2">
						<Label htmlFor={`${idPrefix}-id-card`}>Cédula</Label>
						<Input
							id={`${idPrefix}-id-card`}
							placeholder="Ej. 001-010190-0001A"
							className="uppercase placeholder:normal-case"
							{...form.register("idCard")}
						/>
						<FieldError message={errors.idCard?.message} />
					</div>
				)}

				<div className="space-y-2">
					<Label htmlFor={`${idPrefix}-phone`}>
						Teléfono <span className="text-destructive">*</span>
					</Label>
					<Input
						id={`${idPrefix}-phone`}
						type="tel"
						placeholder="Ej. 8888 7777"
						{...form.register("phone")}
					/>
					<FieldError message={errors.phone?.message} />
				</div>
			</div>

			<div className="space-y-2">
				<Label htmlFor={`${idPrefix}-address`}>Dirección</Label>
				<Input
					id={`${idPrefix}-address`}
					placeholder="Dirección del cliente"
					aria-describedby={`${idPrefix}-address-hint`}
					{...form.register("address")}
				/>
				<p
					id={`${idPrefix}-address-hint`}
					className="text-xs text-muted-foreground"
				>
					Necesaria para ventas con envío.
				</p>
				<FieldError message={errors.address?.message} />
			</div>

			{errors.root ? (
				<div className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
					{errors.root.message}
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
							: "Crear cliente"}
				</Button>
			</PageFormFooter>
		</form>
	);
}
