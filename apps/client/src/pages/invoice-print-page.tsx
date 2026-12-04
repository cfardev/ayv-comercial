import {
	IconArrowLeft,
	IconFileDownload,
	IconPrinter,
} from "@tabler/icons-react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { InvoiceDocument } from "@/modules/invoices/components/invoice-document.js";
import { useInvoice } from "@/modules/invoices/hooks/use-invoices.js";
import { downloadInvoicePdf } from "@/modules/invoices/utils/invoice-pdf.js";

// Letter size; the sheet prints on white whatever the theme.
const PRINT_CSS = `@media print {
	@page { size: letter; margin: 12mm; }
	html, body { background: #fff !important; }
}`;

/**
 * `/facturacion/:id`: the invoice as it prints. Mounted outside the dashboard
 * layout so the page has no menu and its scroll container does not clip the print.
 * Read only: invoices are never edited or voided (BR-FAC-06), only reprinted.
 */
export function InvoicePrintPage() {
	const { id } = useParams();
	const navigate = useNavigate();
	const { data: invoice, isLoading, error } = useInvoice(id);

	return (
		<div className="flex min-h-svh flex-col gap-4 bg-muted p-4 sm:p-8 print:block print:bg-white print:p-0">
			<style>{PRINT_CSS}</style>
			<div className="mx-auto flex w-full max-w-[816px] flex-wrap items-center gap-2 print:hidden">
				<Button
					type="button"
					variant="ghost"
					className="h-11 cursor-pointer gap-2 md:h-9"
					onClick={() => navigate("/facturacion")}
				>
					<IconArrowLeft className="size-4" />
					Volver a facturación
				</Button>
				{invoice && (
					<div className="ml-auto flex gap-2">
						<Button
							type="button"
							variant="outline"
							className="h-11 cursor-pointer gap-2 md:h-9"
							onClick={() => downloadInvoicePdf(invoice)}
						>
							<IconFileDownload className="size-4" />
							Descargar PDF
						</Button>
						<Button
							type="button"
							className="h-11 cursor-pointer gap-2 md:h-9"
							onClick={() => window.print()}
						>
							<IconPrinter className="size-4" />
							Imprimir
						</Button>
					</div>
				)}
			</div>

			{isLoading ? (
				<Skeleton className="mx-auto h-[600px] w-full max-w-[816px]" />
			) : invoice ? (
				<InvoiceDocument invoice={invoice} />
			) : (
				<p className="text-muted-foreground mx-auto w-full max-w-[816px] rounded-lg border bg-background py-10 text-center text-sm">
					{error?.message ?? "No se encontró la factura."}
				</p>
			)}
		</div>
	);
}
