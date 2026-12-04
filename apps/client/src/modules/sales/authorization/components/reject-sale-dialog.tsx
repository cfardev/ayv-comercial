import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useRejectSale } from "../hooks/use-sale-authorizations.js";
import type { PendingSale } from "../types/api.js";
import { type RejectSaleValues, rejectSaleSchema } from "../types/schema.js";

interface RejectSaleDialogProps {
	/** The sale being rejected; null closes the dialog. */
	sale: PendingSale | null;
	onClose: () => void;
}

export function RejectSaleDialog({ sale, onClose }: RejectSaleDialogProps) {
	const reject = useRejectSale();
	const form = useForm<RejectSaleValues>({
		resolver: zodResolver(rejectSaleSchema),
		defaultValues: { reason: "" },
	});

	useEffect(() => {
		if (sale) form.reset({ reason: "" });
	}, [sale, form]);

	async function handleSubmit(values: RejectSaleValues) {
		if (!sale) return;
		try {
			await reject.mutateAsync({ id: sale.id, reason: values.reason });
			toast.success("Venta rechazada: vuelve al vendedor para corregirla");
			onClose();
		} catch (e) {
			toast.error((e as Error).message);
		}
	}

	const { errors } = form.formState;

	return (
		<Dialog open={sale !== null} onOpenChange={(open) => !open && onClose()}>
			<DialogContent className="sm:max-w-[480px]">
				<DialogHeader>
					<DialogTitle>Rechazar venta</DialogTitle>
					<DialogDescription>
						{sale
							? `La venta de ${sale.customerName} vuelve a ${sale.sellerName} para que la corrija.`
							: null}
					</DialogDescription>
				</DialogHeader>

				<form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
					<div className="space-y-2">
						<Label htmlFor="rejection-reason">Motivo</Label>
						<Textarea
							id="rejection-reason"
							maxLength={300}
							placeholder="Ej.: el descuento supera lo acordado con el cliente"
							aria-invalid={errors.reason ? true : undefined}
							{...form.register("reason")}
						/>
						{errors.reason && (
							<p className="text-sm text-destructive">
								{errors.reason.message}
							</p>
						)}
					</div>

					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							className="cursor-pointer"
							onClick={onClose}
						>
							Cancelar
						</Button>
						<Button
							type="submit"
							variant="destructive"
							className="cursor-pointer"
							disabled={reject.isPending}
						>
							{reject.isPending ? "Rechazando..." : "Rechazar venta"}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
