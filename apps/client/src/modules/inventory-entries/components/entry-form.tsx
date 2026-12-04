import { zodResolver } from "@hookform/resolvers/zod";
import { IconPlus, IconTrash } from "@tabler/icons-react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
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
import { Textarea } from "@/components/ui/textarea";
import { ProductCombobox } from "@/modules/inventory-movements/components/product-combobox.js";
import { useWarehouses } from "@/modules/inventory-stock/hooks/use-stock.js";
import { formatMoney } from "@/modules/products/utils/format-money.js";
import { type EntryFormValues, entryFormSchema } from "../types/schema.js";
import { entryTotal, todayInputValue } from "../utils/entry-payload.js";
import { SupplierPicker } from "./supplier-picker.js";

const EMPTY_LINE = { productId: "", quantity: "1", unitCost: "" };

function FieldError({ message }: { message?: string }) {
	return message ? <p className="text-destructive text-sm">{message}</p> : null;
}

interface EntryFormProps {
	onSubmit: (values: EntryFormValues) => void;
	onCancel: () => void;
	isLoading?: boolean;
	errorMessage?: string | null;
	/** INVENTORY types the cost but does not see the accumulated total (S-06). */
	showTotal: boolean;
}

export function EntryForm({
	onSubmit,
	onCancel,
	isLoading,
	errorMessage,
	showTotal,
}: EntryFormProps) {
	const { data: warehouses = [] } = useWarehouses();
	const form = useForm<EntryFormValues>({
		resolver: zodResolver(entryFormSchema),
		defaultValues: {
			supplierId: "",
			warehouseId: "",
			entryDate: todayInputValue(),
			notes: "",
			items: [EMPTY_LINE],
		},
	});
	const { fields, append, remove } = useFieldArray({
		control: form.control,
		name: "items",
	});
	const items = useWatch({ control: form.control, name: "items" });
	const { errors } = form.formState;

	return (
		<form
			onSubmit={form.handleSubmit(onSubmit)}
			className="flex flex-col gap-6"
			noValidate
		>
			<div className="grid gap-4 md:grid-cols-3">
				<div className="flex flex-col gap-2">
					<Label htmlFor="entry-supplier">
						Proveedor <span className="text-destructive">*</span>
					</Label>
					<Controller
						control={form.control}
						name="supplierId"
						render={({ field }) => (
							<SupplierPicker
								id="entry-supplier"
								value={field.value}
								onValueChange={field.onChange}
								invalid={Boolean(errors.supplierId)}
							/>
						)}
					/>
					<FieldError message={errors.supplierId?.message} />
				</div>

				<div className="flex flex-col gap-2">
					<Label htmlFor="entry-warehouse">
						Bodega <span className="text-destructive">*</span>
					</Label>
					<Controller
						control={form.control}
						name="warehouseId"
						render={({ field }) => (
							<Select value={field.value} onValueChange={field.onChange}>
								<SelectTrigger
									id="entry-warehouse"
									aria-invalid={Boolean(errors.warehouseId)}
									className="w-full cursor-pointer data-[size=default]:h-11 md:data-[size=default]:h-9"
								>
									<SelectValue placeholder="Elige la bodega" />
								</SelectTrigger>
								<SelectContent>
									{warehouses.map((w) => (
										<SelectItem
											key={w.id}
											value={w.id}
											className="cursor-pointer"
										>
											{w.name}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						)}
					/>
					<FieldError message={errors.warehouseId?.message} />
				</div>

				<div className="flex flex-col gap-2">
					<Label htmlFor="entry-date">
						Fecha de entrada <span className="text-destructive">*</span>
					</Label>
					<Input
						id="entry-date"
						type="date"
						className="h-11 md:h-9"
						{...form.register("entryDate")}
					/>
					<FieldError message={errors.entryDate?.message} />
				</div>
			</div>

			<section className="flex flex-col gap-3" aria-label="Productos">
				<h2 className="text-base font-semibold">Productos</h2>
				<ul className="flex flex-col gap-3">
					{fields.map((field, index) => {
						const line = items?.[index];
						const lineErrors = errors.items?.[index];
						return (
							<li
								key={field.id}
								className="grid gap-3 rounded-lg border p-3 md:grid-cols-[1fr_8rem_10rem_auto] md:items-start"
							>
								<div className="flex flex-col gap-2">
									<span className="text-sm leading-none font-medium">
										Producto
									</span>
									<Controller
										control={form.control}
										name={`items.${index}.productId`}
										render={({ field: productField }) => (
											<ProductCombobox
												value={productField.value}
												onValueChange={productField.onChange}
											/>
										)}
									/>
									<FieldError message={lineErrors?.productId?.message} />
								</div>
								<div className="grid grid-cols-2 gap-3 md:contents">
									<div className="flex flex-col gap-2">
										<Label htmlFor={`entry-qty-${field.id}`}>Cantidad</Label>
										<Input
											id={`entry-qty-${field.id}`}
											inputMode="numeric"
											placeholder="Cantidad"
											className="h-11 md:h-9"
											{...form.register(`items.${index}.quantity`)}
										/>
										<FieldError message={lineErrors?.quantity?.message} />
									</div>
									<div className="flex flex-col gap-2">
										<Label htmlFor={`entry-cost-${field.id}`}>
											Costo unitario (C$)
										</Label>
										<Input
											id={`entry-cost-${field.id}`}
											inputMode="decimal"
											placeholder="Costo unitario"
											className="h-11 md:h-9"
											{...form.register(`items.${index}.unitCost`)}
										/>
										<FieldError message={lineErrors?.unitCost?.message} />
									</div>
								</div>
								<div className="flex items-center justify-between gap-2 md:mt-6 md:justify-end">
									{showTotal && line ? (
										<span className="text-muted-foreground text-sm tabular-nums">
											Subtotal: {formatMoney(entryTotal([line]))}
										</span>
									) : (
										<span />
									)}
									<Button
										type="button"
										variant="ghost"
										size="icon"
										className="cursor-pointer"
										aria-label="Quitar producto"
										disabled={fields.length === 1}
										onClick={() => remove(index)}
									>
										<IconTrash className="size-4" />
									</Button>
								</div>
							</li>
						);
					})}
				</ul>
				<Button
					type="button"
					variant="outline"
					className="h-11 w-full cursor-pointer gap-2 md:h-9 md:w-fit"
					onClick={() => append(EMPTY_LINE)}
				>
					<IconPlus className="size-4" />
					Agregar producto
				</Button>
			</section>

			<div className="flex flex-col gap-2">
				<Label htmlFor="entry-notes">Observaciones</Label>
				<Textarea
					id="entry-notes"
					rows={2}
					placeholder="Factura del proveedor, condiciones de entrega…"
					{...form.register("notes")}
				/>
				<FieldError message={errors.notes?.message} />
			</div>

			{showTotal && (
				<p className="flex items-center justify-between rounded-lg bg-muted px-4 py-3 text-base font-semibold">
					<span>Total de la entrada</span>
					<span className="tabular-nums">
						{formatMoney(entryTotal(items ?? []))}
					</span>
				</p>
			)}

			{errorMessage ? (
				<div className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
					{errorMessage}
				</div>
			) : null}

			<div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
				<Button
					type="button"
					variant="outline"
					className="h-11 cursor-pointer md:h-9"
					onClick={onCancel}
					disabled={isLoading}
				>
					Cancelar
				</Button>
				<Button
					type="submit"
					className="h-11 cursor-pointer md:h-9"
					disabled={isLoading}
				>
					{isLoading ? "Registrando…" : "Registrar"}
				</Button>
			</div>
		</form>
	);
}
