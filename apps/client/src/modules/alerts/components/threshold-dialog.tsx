import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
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
import { ProductCombobox } from "@/modules/inventory-movements/components/product-combobox.js";
import { useProduct } from "@/modules/products/hooks/use-products.js";
import { useUpdateThreshold } from "../hooks/use-alerts.js";
import type { ThresholdTarget } from "../types/api.js";
import {
	type ThresholdFormInput,
	type ThresholdFormValues,
	thresholdFormSchema,
} from "../types/schema.js";

interface ThresholdDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** Product of an alert; null lets the user search any active product. */
	product: ThresholdTarget | null;
}

export function ThresholdDialog({
	open,
	onOpenChange,
	product,
}: ThresholdDialogProps) {
	const update = useUpdateThreshold();
	const form = useForm<ThresholdFormInput, unknown, ThresholdFormValues>({
		resolver: zodResolver(thresholdFormSchema),
		defaultValues: { productId: "", lowStockThreshold: "" },
	});

	useEffect(() => {
		if (open) {
			form.reset({
				productId: product?.id ?? "",
				lowStockThreshold: product ? String(product.lowStockThreshold) : "",
			});
		}
	}, [open, product, form]);

	// A product picked in the search starts from its current threshold.
	const pickedId = form.watch("productId");
	const { data: picked } = useProduct(product ? null : pickedId || null);
	useEffect(() => {
		if (picked) {
			form.setValue("lowStockThreshold", String(picked.lowStockThreshold), {
				shouldValidate: true,
			});
		}
	}, [picked, form]);

	async function handleSubmit(values: ThresholdFormValues) {
		try {
			await update.mutateAsync(values);
			toast.success(
				values.lowStockThreshold === 0
					? "Umbral en 0: el producto ya no genera alertas"
					: "Umbral guardado",
			);
			onOpenChange(false);
		} catch (e) {
			toast.error((e as Error).message);
		}
	}

	const { errors } = form.formState;

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-[440px]">
				<DialogHeader>
					<DialogTitle>Definir umbral de stock</DialogTitle>
					<DialogDescription>
						Hay alerta en una bodega cuando sus existencias llegan a este número
						o bajan de él. Con 0, el producto no genera alertas.
					</DialogDescription>
				</DialogHeader>

				<form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
					<div className="space-y-2">
						<Label>Producto</Label>
						{product ? (
							<p className="font-medium">{product.name}</p>
						) : (
							<Controller
								control={form.control}
								name="productId"
								render={({ field }) => (
									<ProductCombobox
										value={field.value}
										onValueChange={field.onChange}
									/>
								)}
							/>
						)}
						{errors.productId && (
							<p className="text-sm text-destructive">
								{errors.productId.message}
							</p>
						)}
					</div>

					<div className="space-y-2">
						<Label htmlFor="low-stock-threshold">Umbral</Label>
						<Input
							id="low-stock-threshold"
							type="number"
							inputMode="numeric"
							min={0}
							max={100_000}
							step={1}
							{...form.register("lowStockThreshold")}
						/>
						{errors.lowStockThreshold && (
							<p className="text-sm text-destructive">
								{errors.lowStockThreshold.message}
							</p>
						)}
					</div>

					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							className="cursor-pointer"
							onClick={() => onOpenChange(false)}
						>
							Cancelar
						</Button>
						<Button
							type="submit"
							className="cursor-pointer"
							disabled={update.isPending}
						>
							{update.isPending ? "Guardando..." : "Guardar"}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
