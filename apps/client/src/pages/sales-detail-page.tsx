import {
	IconAlertTriangle,
	IconArrowLeft,
	IconPencil,
} from "@tabler/icons-react";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth-context";
import { PERMISSION_KEYS } from "@/lib/permission-keys";
import { formatMoney } from "@/modules/products/utils/format-money.js";
import { SaleForm } from "@/modules/sales/components/sale-form.js";
import { SaleStatusBadge } from "@/modules/sales/components/sale-status-badge.js";
import { SaleTotals } from "@/modules/sales/components/sale-totals.js";
import {
	useResubmitSale,
	useSale,
	useStockItems,
} from "@/modules/sales/hooks/use-sales.js";
import {
	AUTHORIZATION_REASON_LABELS,
	type Sale,
} from "@/modules/sales/types/api.js";
import type { SaleFormValues } from "@/modules/sales/types/schema.js";
import { formatSaleDate } from "@/modules/sales/utils/format-sale-date.js";
import {
	buildSalePayload,
	saleToFormValues,
} from "@/modules/sales/utils/sale-payload.js";
import { toCents } from "@/modules/sales/utils/sale-rules.js";

function Field({ label, value }: { label: string; value: string }) {
	return (
		<div className="flex min-w-0 flex-col gap-0.5">
			<dt className="text-muted-foreground text-xs">{label}</dt>
			<dd className="break-words">{value}</dd>
		</div>
	);
}

/** Reopens a rejected sale in the form, with today's prices and stock. */
function ResubmitForm({ sale, onDone }: { sale: Sale; onDone: () => void }) {
	const resubmit = useResubmitSale(sale.id);
	const productIds = [...new Set(sale.items?.map((i) => i.productId))];
	const productQueries = useStockItems(productIds, true);

	if (productQueries.some((q) => q.isPending)) {
		return <Skeleton className="h-64 w-full" />;
	}
	const products = productQueries.flatMap((q) => (q.data ? [q.data] : []));
	const defaultValues = saleToFormValues(sale, products);
	const dropped = (sale.items ?? []).filter(
		(i) => !products.some((p) => p.id === i.productId),
	);

	function onSubmit(values: SaleFormValues) {
		resubmit.mutate(buildSalePayload(values), {
			onSuccess: (updated) => {
				toast.success(
					updated.status === "CONFIRMED"
						? "Venta confirmada"
						: "Venta enviada a autorización",
				);
				onDone();
			},
		});
	}

	return (
		<div className="flex flex-col gap-4">
			{dropped.length > 0 && (
				<p className="rounded-md border border-amber-500/50 bg-amber-500/10 px-3 py-2 text-sm">
					Se quitaron productos que ya no están a la venta:{" "}
					{dropped.map((i) => i.productName).join(", ")}.
				</p>
			)}
			<SaleForm
				defaultValues={defaultValues}
				customerName={sale.customerName}
				onSubmit={onSubmit}
				onCancel={onDone}
				submitLabel="Reenviar venta"
				isLoading={resubmit.isPending}
				errorMessage={resubmit.error?.message}
			/>
		</div>
	);
}

export function SalesDetailPage() {
	const { id } = useParams();
	const navigate = useNavigate();
	const { user, can } = useAuth();
	const { data: sale, isLoading, error } = useSale(id);
	const [editing, setEditing] = useState(false);

	// BR-SAL-08: only its seller or an ADMIN corrects a rejected sale.
	const canResubmit =
		sale?.status === "IN_PROGRESS" &&
		can(PERMISSION_KEYS.SALES_CREATE) &&
		(sale.sellerId === user?.id || can(PERMISSION_KEYS.SALES_READ_ALL));

	return (
		<div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
			<Button
				type="button"
				variant="ghost"
				className="-ml-2 w-fit cursor-pointer gap-2 text-muted-foreground"
				onClick={() => navigate("/ventas")}
			>
				<IconArrowLeft className="size-4" />
				Volver a ventas
			</Button>

			{isLoading ? (
				<Skeleton className="h-64 w-full" />
			) : !sale ? (
				<p className="text-muted-foreground rounded-lg border py-10 text-center text-sm">
					{error?.message ?? "No se encontró la venta."}
				</p>
			) : (
				<>
					<div className="flex flex-wrap items-center justify-between gap-3">
						<div>
							<h1 className="text-2xl font-semibold tracking-tight">
								{editing ? "Corregir venta" : "Venta"}
							</h1>
							<p className="text-muted-foreground text-sm">
								{formatSaleDate(sale.createdAt)}
							</p>
						</div>
						<SaleStatusBadge status={sale.status} />
					</div>

					{sale.status === "IN_PROGRESS" && (
						<div className="flex flex-col gap-3 rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-sm">
							<p className="flex items-start gap-2">
								<IconAlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
								<span>
									<span className="font-medium">
										El administrador rechazó la venta:
									</span>{" "}
									{sale.rejectionReason ?? "sin motivo registrado"}
								</span>
							</p>
							{canResubmit && !editing && (
								<Button
									type="button"
									className="h-11 w-full cursor-pointer gap-2 sm:w-fit md:h-9"
									onClick={() => setEditing(true)}
								>
									<IconPencil className="size-4" />
									Corregir y reenviar
								</Button>
							)}
						</div>
					)}

					{sale.status === "PENDING_AUTHORIZATION" && (
						<p className="rounded-md border border-amber-500/50 bg-amber-500/10 px-3 py-2 text-sm">
							Espera a que el administrador autorice los descuentos marcados.
						</p>
					)}

					{editing && canResubmit ? (
						<ResubmitForm sale={sale} onDone={() => setEditing(false)} />
					) : (
						<>
							<dl className="grid gap-3 rounded-lg border p-4 text-sm sm:grid-cols-2">
								<Field label="Cliente" value={sale.customerName} />
								<Field label="Vendedor" value={sale.sellerName} />
								<Field
									label="Dirección de envío"
									value={sale.shippingAddress ?? "Sin envío"}
								/>
								{sale.authorizedByName && (
									<Field label="Autorizada por" value={sale.authorizedByName} />
								)}
								{sale.confirmedAt && (
									<Field
										label="Confirmada"
										value={formatSaleDate(sale.confirmedAt)}
									/>
								)}
							</dl>

							<section className="flex flex-col gap-3" aria-label="Productos">
								<h2 className="text-base font-semibold">Productos</h2>
								<ul className="flex flex-col gap-3">
									{sale.items?.map((item) => (
										<li
											key={item.id}
											className="flex flex-col gap-1 rounded-lg border p-3 text-sm"
										>
											<div className="flex items-start justify-between gap-3">
												<span className="min-w-0 font-medium break-words">
													{item.productName}
												</span>
												<span className="shrink-0 font-medium tabular-nums">
													{formatMoney(item.subtotal)}
												</span>
											</div>
											<span className="text-muted-foreground">
												{item.warehouseName} · {item.quantity} ×{" "}
												{formatMoney(item.unitPrice)}
												{toCents(item.unitDiscount) > 0 &&
													` − ${formatMoney(item.unitDiscount)} c/u`}
											</span>
											{item.authorizationReason && (
												<span className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
													<IconAlertTriangle className="size-4 shrink-0" />
													{sale.confirmedAt
														? "Autorizado"
														: "Requiere autorización"}
													:{" "}
													{
														AUTHORIZATION_REASON_LABELS[
															item.authorizationReason
														]
													}
												</span>
											)}
										</li>
									))}
								</ul>
							</section>

							<SaleTotals
								subtotal={toCents(sale.subtotal)}
								discountTotal={toCents(sale.discountTotal)}
								total={toCents(sale.total)}
							/>
						</>
					)}
				</>
			)}
		</div>
	);
}
