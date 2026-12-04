import { IconCircleCheck, IconClockHour4 } from "@tabler/icons-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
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
import { SaleForm } from "@/modules/sales/components/sale-form.js";
import { useCreateSale } from "@/modules/sales/hooks/use-sales.js";
import type { Sale } from "@/modules/sales/types/api.js";
import type { SaleFormValues } from "@/modules/sales/types/schema.js";
import { buildSalePayload } from "@/modules/sales/utils/sale-payload.js";

export function SalesCreatePage() {
	const navigate = useNavigate();
	const createSale = useCreateSale();
	const [registered, setRegistered] = useState<Sale | null>(null);
	// Remounting the form clears it for the next sale.
	const [formKey, setFormKey] = useState(0);

	function onSubmit(values: SaleFormValues) {
		createSale.mutate(buildSalePayload(values), { onSuccess: setRegistered });
	}

	function startAnother() {
		setRegistered(null);
		createSale.reset();
		setFormKey((key) => key + 1);
	}

	const confirmed = registered?.status === "CONFIRMED";

	return (
		<div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
			<div>
				<h1 className="text-2xl font-semibold tracking-tight">Nueva venta</h1>
				<p className="text-muted-foreground text-sm">
					Elige el cliente y los productos. El precio es el vigente; solo puedes
					aplicar descuento por unidad.
				</p>
			</div>

			<SaleForm
				key={formKey}
				onSubmit={onSubmit}
				onCancel={() => navigate("/ventas")}
				submitLabel="Registrar venta"
				isLoading={createSale.isPending}
				errorMessage={createSale.error?.message}
			/>

			<Dialog
				open={registered !== null}
				onOpenChange={(open) => !open && startAnother()}
			>
				<DialogContent showCloseButton={false}>
					<DialogHeader className="items-center text-center">
						{confirmed ? (
							<IconCircleCheck className="size-12 text-emerald-600" />
						) : (
							<IconClockHour4 className="size-12 text-amber-500" />
						)}
						<DialogTitle>
							{confirmed ? "Venta confirmada" : "Venta enviada a autorización"}
						</DialogTitle>
						<DialogDescription>
							{confirmed
								? "Las existencias ya se descontaron."
								: "Lleva descuentos que debe autorizar el administrador. Sigue su estado en Ventas."}
						</DialogDescription>
						{registered && (
							<p className="text-lg font-semibold tabular-nums">
								{formatMoney(registered.total)}{" "}
								<span className="text-muted-foreground text-sm font-normal">
									sin IVA
								</span>
							</p>
						)}
					</DialogHeader>
					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							className="h-11 cursor-pointer md:h-9"
							onClick={() => registered && navigate(`/ventas/${registered.id}`)}
						>
							Ver venta
						</Button>
						<Button
							type="button"
							className="h-11 cursor-pointer md:h-9"
							onClick={startAnother}
						>
							Registrar otra venta
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	);
}
