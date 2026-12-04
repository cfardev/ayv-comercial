import { zodResolver } from "@hookform/resolvers/zod";
import type { ComponentPropsWithoutRef } from "react";
import { useEffect, useMemo } from "react";
import { Controller, type Resolver, useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { Product } from "../types/api.js";
import { type ProductFormValues, productFormSchema } from "../types/schema.js";
import { formatMoney } from "../utils/format-money.js";
import { BrandCombobox } from "./brand-combobox.js";
import {
	ProductImageDropzone,
	type ProductImageValue,
} from "./product-image-dropzone.js";

function PageFormFooter(props: ComponentPropsWithoutRef<"div">) {
	return (
		<div
			className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end"
			{...props}
		/>
	);
}

export interface ProductFormProps {
	product?: Product | null;
	onSubmit: (data: ProductFormValues) => void;
	onCancel: () => void;
	errorMessage?: string | null;
	isLoading?: boolean;
	/** Wrap actions in DialogFooter vs a plain flex row for full-page layout */
	layout: "dialog" | "page";
	/** Prefix for DOM ids to avoid clashes when nesting (e.g. page vs modal) */
	idPrefix?: string;
}

export function ProductForm({
	product,
	onSubmit,
	onCancel,
	errorMessage,
	isLoading,
	layout,
	idPrefix = "product-form",
}: ProductFormProps) {
	const defaultValues = useMemo<ProductFormValues>(() => {
		if (product) {
			const imgs: ProductImageValue[] = [...product.images]
				.sort((a, b) => a.sortOrder - b.sortOrder)
				.map((img, i) => ({
					url: img.url,
					fileKey: img.fileKey ?? undefined,
					sortOrder: i,
				}));

			return {
				barcode: product.barcode,
				name: product.name,
				features: product.features ?? "",
				// Not editable here; kept only so the shared schema validates.
				cost: Number(product.cost ?? 0),
				price: Number(product.price),
				warrantyMonths: product.warrantyMonths,
				brandMode: "existing",
				brandId: product.brandId,
				newBrandName: "",
				images: imgs,
			};
		}

		return {
			barcode: "",
			name: "",
			features: "",
			cost: 0,
			price: 0,
			warrantyMonths: 0,
			brandMode: "existing",
			brandId: "",
			newBrandName: "",
			images: [],
		};
	}, [product]);

	const form = useForm<ProductFormValues>({
		resolver: zodResolver(productFormSchema) as Resolver<ProductFormValues>,
		defaultValues,
	});

	useEffect(() => {
		if (errorMessage) {
			form.setError("root", { message: errorMessage });
		}
	}, [errorMessage, form]);

	function handleSubmit(values: ProductFormValues) {
		form.clearErrors("root");
		onSubmit(values);
	}

	const Footer = layout === "dialog" ? DialogFooter : PageFormFooter;

	const brandMode = useWatch({
		control: form.control,
		name: "brandMode",
		defaultValue: "existing",
	});
	const watchedBrandId = useWatch({
		control: form.control,
		name: "brandId",
		defaultValue: "",
	});

	const watchedCost = useWatch({
		control: form.control,
		name: "cost",
		defaultValue: 0,
	});
	const watchedPrice = useWatch({
		control: form.control,
		name: "price",
		defaultValue: 0,
	});

	const costNum = Number(watchedCost) || 0;
	const priceNum = Number(watchedPrice) || 0;
	const isEditing = Boolean(product);
	const hasNegativeMargin = !isEditing && priceNum < costNum;

	const brandFallbackLabel =
		product?.brandId && product.brandId === watchedBrandId
			? (product.brandName ?? "")
			: undefined;

	const barcodeId = `${idPrefix}-barcode`;
	const nameId = `${idPrefix}-name`;
	const featuresId = `${idPrefix}-features`;
	const costId = `${idPrefix}-cost`;
	const priceId = `${idPrefix}-price`;
	const warrantyId = `${idPrefix}-warranty-months`;
	const newBrandId = `${idPrefix}-new-brand-name`;

	return (
		<form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
			<div className="space-y-2">
				<Label>
					Imágenes <span className="text-destructive">*</span>
				</Label>
				<Controller
					control={form.control}
					name="images"
					render={({ field }) => (
						<ProductImageDropzone
							value={field.value}
							onChange={field.onChange}
							disabled={Boolean(isLoading)}
						/>
					)}
				/>
				{form.formState.errors.images && (
					<p className="text-sm text-destructive">
						{form.formState.errors.images.message}
					</p>
				)}
			</div>

			<div className="grid gap-3 sm:grid-cols-2">
				<div className="space-y-2">
					<Label htmlFor={barcodeId}>
						Código de barras <span className="text-destructive">*</span>
					</Label>
					<Input
						id={barcodeId}
						placeholder="Ej: 7501234567890"
						{...form.register("barcode")}
					/>
					{form.formState.errors.barcode && (
						<p className="text-sm text-destructive">
							{form.formState.errors.barcode.message}
						</p>
					)}
				</div>
				<div className="space-y-2">
					<Label htmlFor={nameId}>
						Nombre <span className="text-destructive">*</span>
					</Label>
					<Input
						id={nameId}
						placeholder="Nombre del producto"
						{...form.register("name")}
					/>
					{form.formState.errors.name && (
						<p className="text-sm text-destructive">
							{form.formState.errors.name.message}
						</p>
					)}
				</div>
			</div>

			<div className="space-y-2">
				<Label htmlFor={featuresId}>Características</Label>
				<Textarea
					id={featuresId}
					placeholder="Opcional"
					{...form.register("features")}
				/>
			</div>

			<div className="space-y-2 sm:max-w-[200px]">
				<Label htmlFor={warrantyId}>
					Garantía (meses) <span className="text-destructive">*</span>
				</Label>
				<Input
					id={warrantyId}
					type="number"
					step="1"
					min={0}
					max={120}
					{...form.register("warrantyMonths")}
				/>
				{form.formState.errors.warrantyMonths && (
					<p className="text-sm text-destructive">
						{form.formState.errors.warrantyMonths.message}
					</p>
				)}
			</div>

			<div className="space-y-3 rounded-lg border border-border/50 bg-muted/30 p-3">
				<Label>
					Marca <span className="text-destructive">*</span>
				</Label>
				<Controller
					control={form.control}
					name="brandMode"
					render={({ field }) => (
						<ToggleGroup
							type="single"
							variant="outline"
							className="w-full justify-stretch sm:w-auto"
							value={field.value}
							onValueChange={(next) => {
								if (!next) return;
								field.onChange(next);
								if (next === "existing") {
									form.setValue("newBrandName", "");
								} else {
									form.setValue("brandId", "");
								}
								form.clearErrors(["brandId", "newBrandName"]);
							}}
							disabled={Boolean(isLoading)}
						>
							<ToggleGroupItem
								value="existing"
								aria-label="Marca existente"
								className="cursor-pointer flex-1"
							>
								Marca existente
							</ToggleGroupItem>
							<ToggleGroupItem
								value="new"
								aria-label="Nueva marca"
								className="cursor-pointer flex-1"
							>
								Nueva marca
							</ToggleGroupItem>
						</ToggleGroup>
					)}
				/>
				{(brandMode ?? "existing") === "existing" ? (
					<div className="space-y-2">
						<Controller
							control={form.control}
							name="brandId"
							render={({ field }) => (
								<BrandCombobox
									value={field.value}
									onValueChange={(id) => {
										field.onChange(id);
										form.clearErrors("brandId");
									}}
									disabled={Boolean(isLoading)}
									fallbackLabel={brandFallbackLabel}
								/>
							)}
						/>
						{form.formState.errors.brandId && (
							<p className="text-sm text-destructive">
								{form.formState.errors.brandId.message}
							</p>
						)}
					</div>
				) : (
					<div className="space-y-2">
						<Label htmlFor={newBrandId} className="sr-only">
							Nueva marca
						</Label>
						<Input
							id={newBrandId}
							placeholder="Nombre de la nueva marca"
							className="cursor-text"
							disabled={Boolean(isLoading)}
							{...form.register("newBrandName")}
						/>
						{form.formState.errors.newBrandName && (
							<p className="text-sm text-destructive">
								{form.formState.errors.newBrandName.message}
							</p>
						)}
					</div>
				)}
			</div>

			{product ? (
				<div className="rounded-lg border border-border/50 bg-muted/30 p-3 text-sm">
					<p>
						<span className="text-muted-foreground">Precio: </span>
						<span className="font-medium tabular-nums">
							{formatMoney(product.price)}
						</span>
						{product.cost !== undefined ? (
							<>
								<span className="text-muted-foreground"> · Costo: </span>
								<span className="font-medium tabular-nums">
									{formatMoney(product.cost)}
								</span>
							</>
						) : null}
						<span className="text-muted-foreground">
							{" "}
							· Umbral de stock bajo:{" "}
						</span>
						<span className="font-medium tabular-nums">
							{product.lowStockThreshold}
						</span>
					</p>
					<p className="text-muted-foreground">
						El precio y el costo solo los cambia un administrador con «Cambiar
						precio».
					</p>
				</div>
			) : (
				<div className="grid gap-3 sm:grid-cols-2">
					<div className="space-y-2">
						<Label htmlFor={costId}>
							Costo <span className="text-destructive">*</span>
						</Label>
						<Input
							id={costId}
							type="number"
							step="0.01"
							min={0}
							{...form.register("cost")}
						/>
						{form.formState.errors.cost && (
							<p className="text-sm text-destructive">
								{form.formState.errors.cost.message}
							</p>
						)}
					</div>
					<div className="space-y-2">
						<Label htmlFor={priceId}>
							Precio de venta <span className="text-destructive">*</span>
						</Label>
						<Input
							id={priceId}
							type="number"
							step="0.01"
							min={0}
							{...form.register("price")}
						/>
						{form.formState.errors.price && (
							<p className="text-sm text-destructive">
								{form.formState.errors.price.message}
							</p>
						)}
					</div>
				</div>
			)}

			{hasNegativeMargin && (
				<div className="rounded-md border border-amber-500/50 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
					El precio de venta es menor que el costo. Puedes guardar de todas
					formas.
				</div>
			)}

			{form.formState.errors.root && (
				<p className="text-sm text-destructive">
					{form.formState.errors.root.message}
				</p>
			)}

			<Footer>
				<Button
					type="button"
					variant="outline"
					className="cursor-pointer"
					onClick={onCancel}
				>
					Cancelar
				</Button>
				<Button
					type="submit"
					className="cursor-pointer"
					disabled={Boolean(isLoading)}
				>
					{isLoading ? "Guardando…" : "Guardar"}
				</Button>
			</Footer>
		</form>
	);
}
