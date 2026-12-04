import { zodResolver } from "@hookform/resolvers/zod";
import {
	IconAlertTriangle,
	IconTrash,
	IconUserPlus,
} from "@tabler/icons-react";
import { useState } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { useAuth } from "@/lib/auth-context";
import { PERMISSION_KEYS } from "@/lib/permission-keys";
import type { Customer } from "@/modules/customers/types/api.js";
import { formatMoney } from "@/modules/products/utils/format-money.js";
import { AUTHORIZATION_REASON_LABELS } from "../types/api.js";
import { type SaleFormValues, saleFormSchema } from "../types/schema.js";
import { newSaleLine, ruleLines } from "../utils/sale-payload.js";
import { authorizationReasons, saleTotals } from "../utils/sale-rules.js";
import { CustomerPicker } from "./customer-picker.js";
import { NewCustomerDialog } from "./new-customer-dialog.js";
import { ProductPicker } from "./product-picker.js";
import { SaleTotals } from "./sale-totals.js";

const EMPTY_SALE: SaleFormValues = {
	customerId: "",
	withShipping: false,
	shippingAddress: "",
	items: [],
};

function FieldError({ message }: { message?: string }) {
	return message ? <p className="text-destructive text-sm">{message}</p> : null;
}

interface SaleFormProps {
	onSubmit: (values: SaleFormValues) => void;
	onCancel: () => void;
	/** A rejected sale being corrected. */
	defaultValues?: SaleFormValues;
	customerName?: string;
	submitLabel: string;
	isLoading?: boolean;
	errorMessage?: string | null;
}

export function SaleForm({
	onSubmit,
	onCancel,
	defaultValues = EMPTY_SALE,
	customerName: initialCustomerName = "",
	submitLabel,
	isLoading,
	errorMessage,
}: SaleFormProps) {
	const { can } = useAuth();
	// S-04: an ADMIN's sale is confirmed on registration, discounts included.
	const canAuthorize = can(PERMISSION_KEYS.SALES_AUTHORIZE);
	const form = useForm<SaleFormValues>({
		resolver: zodResolver(saleFormSchema),
		defaultValues,
	});
	const { fields, append, remove } = useFieldArray({
		control: form.control,
		name: "items",
	});
	const items = useWatch({ control: form.control, name: "items" }) ?? [];
	const withShipping = useWatch({
		control: form.control,
		name: "withShipping",
	});
	const customerId = useWatch({ control: form.control, name: "customerId" });
	const [customerName, setCustomerName] = useState(initialCustomerName);
	const [newCustomerOpen, setNewCustomerOpen] = useState(false);
	const { errors, isSubmitted } = form.formState;

	const lines = ruleLines(items);
	const reasons = authorizationReasons(lines);
	const totals = saleTotals(lines);
	const needsAuthorization = reasons.some(Boolean);

	function selectCustomer(customer: Customer) {
		form.setValue("customerId", customer.id, { shouldValidate: isSubmitted });
		// BR-SAL-09: shipping goes to the customer's address unless changed.
		form.setValue("shippingAddress", customer.address ?? "");
		setCustomerName(customer.name);
	}

	return (
		<>
			<form
				onSubmit={form.handleSubmit(onSubmit)}
				className="flex min-w-0 flex-col gap-6"
				noValidate
			>
				<section className="flex flex-col gap-2" aria-label="Cliente">
					<Label htmlFor="sale-customer">
						Cliente <span className="text-destructive">*</span>
					</Label>
					<div className="flex gap-2">
						<div className="min-w-0 flex-1">
							<CustomerPicker
								id="sale-customer"
								value={customerId}
								onSelect={selectCustomer}
								fallbackLabel={customerName}
								invalid={Boolean(errors.customerId)}
							/>
						</div>
						{can(PERMISSION_KEYS.CUSTOMERS_CREATE) && (
							<Button
								type="button"
								variant="outline"
								className="h-11 shrink-0 cursor-pointer gap-2 md:h-9"
								onClick={() => setNewCustomerOpen(true)}
							>
								<IconUserPlus className="size-4" />
								Nuevo cliente
							</Button>
						)}
					</div>
					<FieldError message={errors.customerId?.message} />
				</section>

				<section className="flex flex-col gap-3" aria-label="Productos">
					<h2 className="text-base font-semibold">Productos</h2>
					{fields.length > 0 && (
						<ul className="flex flex-col gap-3">
							{fields.map((field, index) => {
								const line = items[index] ?? field;
								const lineErrors = errors.items?.[index];
								const reason = reasons[index];
								return (
									<li
										key={field.id}
										className="flex min-w-0 flex-col gap-3 rounded-lg border p-3"
									>
										<div className="flex items-start justify-between gap-2">
											<div className="min-w-0">
												<p className="truncate font-medium">
													{line.product.name}
												</p>
												<p className="text-muted-foreground text-xs">
													{formatMoney(line.product.price)} c/u ·{" "}
													{line.product.barcode}
												</p>
											</div>
											<Button
												type="button"
												variant="ghost"
												size="icon"
												className="shrink-0 cursor-pointer"
												aria-label={`Quitar ${line.product.name}`}
												onClick={() => remove(index)}
											>
												<IconTrash className="size-4" />
											</Button>
										</div>
										<div className="grid grid-cols-2 gap-3 md:grid-cols-[1fr_7rem_10rem]">
											<div className="col-span-2 flex min-w-0 flex-col gap-2 md:col-span-1">
												<Label htmlFor={`sale-warehouse-${field.id}`}>
													Bodega
												</Label>
												<Controller
													control={form.control}
													name={`items.${index}.warehouseId`}
													render={({ field: warehouseField }) => (
														<Select
															value={warehouseField.value}
															onValueChange={warehouseField.onChange}
														>
															<SelectTrigger
																id={`sale-warehouse-${field.id}`}
																aria-invalid={Boolean(lineErrors?.warehouseId)}
																className="w-full cursor-pointer data-[size=default]:h-11 md:data-[size=default]:h-9"
															>
																<SelectValue placeholder="Elige la bodega" />
															</SelectTrigger>
															<SelectContent>
																{line.product.stocks.map((s) => (
																	<SelectItem
																		key={s.warehouseId}
																		value={s.warehouseId}
																		disabled={s.quantity === 0}
																		className="cursor-pointer"
																	>
																		{s.warehouseName} · {s.quantity} disponibles
																	</SelectItem>
																))}
															</SelectContent>
														</Select>
													)}
												/>
												<FieldError
													message={lineErrors?.warehouseId?.message}
												/>
											</div>
											<div className="flex min-w-0 flex-col gap-2">
												<Label htmlFor={`sale-qty-${field.id}`}>Cantidad</Label>
												<Input
													id={`sale-qty-${field.id}`}
													inputMode="numeric"
													className="h-11 md:h-9"
													aria-invalid={Boolean(lineErrors?.quantity)}
													{...form.register(`items.${index}.quantity`)}
												/>
												<FieldError message={lineErrors?.quantity?.message} />
											</div>
											<div className="flex min-w-0 flex-col gap-2">
												<Label htmlFor={`sale-discount-${field.id}`}>
													Descuento c/u (C$)
												</Label>
												<Input
													id={`sale-discount-${field.id}`}
													inputMode="decimal"
													placeholder="0"
													className="h-11 md:h-9"
													aria-invalid={Boolean(lineErrors?.unitDiscount)}
													{...form.register(`items.${index}.unitDiscount`)}
												/>
												<FieldError
													message={lineErrors?.unitDiscount?.message}
												/>
											</div>
										</div>
										<div className="flex flex-wrap items-center justify-between gap-2 text-sm">
											{reason ? (
												<p className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
													<IconAlertTriangle className="size-4 shrink-0" />
													{canAuthorize
														? "Lo autorizas al registrar"
														: "Requiere autorización"}
													: {AUTHORIZATION_REASON_LABELS[reason]}
												</p>
											) : (
												<span />
											)}
											<span className="font-medium tabular-nums">
												Subtotal:{" "}
												{formatMoney((totals.lineSubtotals[index] ?? 0) / 100)}
											</span>
										</div>
									</li>
								);
							})}
						</ul>
					)}
					<ProductPicker
						onSelect={(product) =>
							append(
								newSaleLine(
									product,
									items
										.filter((item) => item.product.id === product.id)
										.map((item) => item.warehouseId),
								),
							)
						}
					/>
					<FieldError
						message={errors.items?.message ?? errors.items?.root?.message}
					/>
				</section>

				<section className="flex flex-col gap-3" aria-label="Envío">
					<div className="flex items-center gap-2">
						<Controller
							control={form.control}
							name="withShipping"
							render={({ field }) => (
								<Checkbox
									id="sale-with-shipping"
									className="cursor-pointer"
									checked={field.value}
									onCheckedChange={(checked) =>
										field.onChange(checked === true)
									}
								/>
							)}
						/>
						<Label htmlFor="sale-with-shipping" className="cursor-pointer">
							Venta con envío
						</Label>
					</div>
					{withShipping && (
						<div className="flex flex-col gap-2">
							<Label htmlFor="sale-shipping-address">Dirección de envío</Label>
							<Textarea
								id="sale-shipping-address"
								rows={2}
								placeholder="Dirección de entrega"
								{...form.register("shippingAddress")}
							/>
							<p className="text-muted-foreground text-xs">
								Por defecto, la dirección del cliente.
							</p>
							<FieldError message={errors.shippingAddress?.message} />
						</div>
					)}
				</section>

				<SaleTotals {...totals} />

				{needsAuthorization && !canAuthorize && (
					<p className="flex items-start gap-2 rounded-md border border-amber-500/50 bg-amber-500/10 px-3 py-2 text-sm">
						<IconAlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
						Esta venta quedará pendiente hasta que el administrador autorice los
						descuentos.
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
						{isLoading ? "Enviando…" : submitLabel}
					</Button>
				</div>
			</form>
			{/* Outside the form: React bubbles the dialog form's submit through the portal. */}
			<NewCustomerDialog
				open={newCustomerOpen}
				onOpenChange={setNewCustomerOpen}
				onCreated={selectCustomer}
			/>
		</>
	);
}
