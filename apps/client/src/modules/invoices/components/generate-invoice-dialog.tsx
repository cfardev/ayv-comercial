import { IconAlertTriangle } from "@tabler/icons-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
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
import { formatMoney } from "@/modules/products/utils/format-money.js";
import { ConfirmDialog } from "@/modules/users/components/confirm-dialog.js";
import { useCreateInvoice } from "../hooks/use-invoices.js";
import type { PendingInvoice } from "../types/api.js";
import {
	customerFields,
	formatTaxRate,
	formatWarranty,
	isMissingRuc,
} from "../utils/invoice-format.js";

interface GenerateInvoiceDialogProps {
	/** The confirmed sale to invoice; null closes the dialog. */
	sale: PendingInvoice | null;
	onClose: () => void;
}

/** «Generar factura»: the sale, the customer and the invoice it would produce, then «Emitir». */
export function GenerateInvoiceDialog({
	sale,
	onClose,
}: GenerateInvoiceDialogProps) {
	const navigate = useNavigate();
	const createInvoice = useCreateInvoice();
	const [confirming, setConfirming] = useState(false);
	const missingRuc = sale ? isMissingRuc(sale) : false;

	function close() {
		createInvoice.reset();
		onClose();
	}

	function emit() {
		if (!sale) return;
		createInvoice.mutate(sale.saleId, {
			onSuccess: (invoice) => {
				toast.success(`Factura ${invoice.displayNumber} emitida`);
				navigate(`/facturacion/${invoice.id}`);
			},
			onSettled: () => setConfirming(false),
		});
	}

	return (
		<Dialog open={sale !== null} onOpenChange={(open) => !open && close()}>
			<DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
				<DialogHeader>
					<DialogTitle>Generar factura</DialogTitle>
					<DialogDescription>
						{sale ? `Venta registrada por ${sale.sellerName}.` : null}
					</DialogDescription>
				</DialogHeader>

				{sale && (
					<div className="flex min-w-0 flex-col gap-4">
						<section aria-label="Cliente" className="flex flex-col gap-2">
							<h3 className="font-semibold">Cliente</h3>
							<dl className="grid gap-1">
								{customerFields(sale).map((field) => (
									<div key={field.label} className="flex min-w-0 gap-2">
										<dt className="text-muted-foreground shrink-0">
											{field.label}:
										</dt>
										<dd className="min-w-0 break-words">{field.value}</dd>
									</div>
								))}
							</dl>
							{missingRuc && (
								<div className="flex flex-col gap-2 rounded-md border border-destructive/50 bg-destructive/10 p-3">
									<p className="flex items-start gap-2">
										<IconAlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
										Datos del cliente incompletos: falta el RUC. Agrégalo para
										poder emitir la factura.
									</p>
									<Button
										asChild
										variant="outline"
										className="h-11 w-full sm:w-fit md:h-9"
									>
										<Link
											to={`/clientes/${sale.customerId}/editar`}
											// The edit page reads the customer from router state.
											state={{
												customer: {
													id: sale.customerId,
													type: sale.customerType,
													name: sale.customerName,
													idCard: sale.customerIdCard,
													ruc: sale.customerRuc,
													phone: sale.customerPhone,
													address: sale.customerAddress,
												},
											}}
										>
											Editar cliente
										</Link>
									</Button>
								</div>
							)}
						</section>

						<section aria-label="Productos" className="flex flex-col gap-2">
							<h3 className="font-semibold">Productos</h3>
							<ul className="flex flex-col gap-2">
								{sale.items.map((item, index) => (
									<li
										// biome-ignore lint/suspicious/noArrayIndexKey: lines have no id and a product can repeat (one line per warehouse)
										key={index}
										className="flex flex-col gap-0.5 rounded-lg border p-3"
									>
										<span className="flex items-start justify-between gap-3">
											<span className="min-w-0 font-medium break-words">
												{item.productName}
											</span>
											<span className="shrink-0 font-medium tabular-nums">
												{formatMoney(item.subtotal)}
											</span>
										</span>
										<span className="text-muted-foreground">
											{item.quantity} × {formatMoney(item.unitPrice)}
											{Number(item.unitDiscount) > 0 &&
												` - ${formatMoney(item.unitDiscount)} c/u`}
											{` · Garantía: ${formatWarranty(item.warrantyMonths)}`}
										</span>
									</li>
								))}
							</ul>
						</section>

						<dl className="flex flex-col gap-2 rounded-lg bg-muted px-4 py-3">
							<div className="flex justify-between gap-4">
								<dt>Subtotal</dt>
								<dd className="tabular-nums">{formatMoney(sale.subtotal)}</dd>
							</div>
							<div className="flex justify-between gap-4">
								<dt>IVA {formatTaxRate(sale.taxRate)}</dt>
								<dd className="tabular-nums">{formatMoney(sale.tax)}</dd>
							</div>
							<div className="flex justify-between gap-4 border-t pt-2 text-base font-semibold">
								<dt>Total</dt>
								<dd className="tabular-nums">{formatMoney(sale.total)}</dd>
							</div>
						</dl>

						{createInvoice.error && (
							<p role="alert" className="text-destructive">
								{createInvoice.error.message}
							</p>
						)}
					</div>
				)}

				<DialogFooter>
					<Button
						type="button"
						variant="outline"
						className="h-11 cursor-pointer md:h-9"
						onClick={close}
					>
						Cancelar
					</Button>
					<Button
						type="button"
						className="h-11 cursor-pointer md:h-9"
						disabled={missingRuc || createInvoice.isPending}
						onClick={() => setConfirming(true)}
					>
						Emitir factura
					</Button>
				</DialogFooter>
			</DialogContent>

			<ConfirmDialog
				open={confirming}
				onOpenChange={setConfirming}
				title="¿Emitir la factura?"
				description="La factura no podrá anularse ni editarse."
				confirmLabel="Emitir"
				onConfirm={emit}
				isLoading={createInvoice.isPending}
			/>
		</Dialog>
	);
}
