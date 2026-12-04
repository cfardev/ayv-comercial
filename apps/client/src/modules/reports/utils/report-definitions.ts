import { formatMoney } from "@/modules/products/utils/format-money.js";
import type {
	ProductMovementRow,
	RoiByEntryRow,
	SalesBySellerRow,
} from "../types/api.js";
import { formatBusinessDate } from "./report-period.js";

type ColumnKind = "number" | "money" | "percent";
type Cell = string | number;

interface ReportColumn<Row> {
	header: string;
	value: (row: Row) => Cell;
	/** Right-aligned. Money and percent get their symbol on screen and in the PDF; Excel keeps the raw number. */
	kind?: ColumnKind;
}

/** One report, ready for the screen, the PDF, print and Excel. */
export interface ReportTable {
	headers: string[];
	kinds: (ColumnKind | undefined)[];
	rows: { id: string; cells: Cell[] }[];
	/** Units sold per product, for the bar chart. */
	bars?: { id: string; label: string; value: number }[];
}

function defineReport<Row>(report: {
	label: string;
	endpoint: string;
	params?: Record<string, string>;
	rowId: (row: Row) => string;
	columns: ReportColumn<Row>[];
	bar?: (row: Row) => { label: string; value: number };
	/** The screen shows this many rows until «Ver todos»; exports always take every row. */
	previewRows?: number;
}) {
	const {
		label,
		endpoint,
		params = {},
		rowId,
		columns,
		bar,
		previewRows,
	} = report;
	return {
		label,
		endpoint,
		params,
		previewRows,
		toTable: (rows: Row[]): ReportTable => ({
			headers: columns.map((column) => column.header),
			kinds: columns.map((column) => column.kind),
			rows: rows.map((row) => ({
				id: rowId(row),
				cells: columns.map((column) => column.value(row)),
			})),
			bars: bar && rows.map((row) => ({ id: rowId(row), ...bar(row) })),
		}),
	};
}

const productReport = (label: string, order: "top" | "bottom") =>
	defineReport<ProductMovementRow>({
		label,
		endpoint: "product-movement",
		// BR-RPT-01: "bottom" lists every active product with 0 sales, so the whole list is fetched.
		params: { order, limit: "all" },
		previewRows: 20,
		rowId: (row) => row.productId,
		columns: [
			{ header: "Código", value: (row) => row.barcode },
			{ header: "Producto", value: (row) => row.productName },
			{ header: "Marca", value: (row) => row.brandName },
			{
				header: "Unidades vendidas",
				value: (row) => row.unitsSold,
				kind: "number",
			},
			{
				header: "Ingreso (sin IVA)",
				value: (row) => Number(row.revenue),
				kind: "money",
			},
		],
		bar: (row) => ({ label: row.productName, value: row.unitsSold }),
	});

export const REPORTS = {
	"top-products": productReport("Productos más vendidos", "top"),
	"bottom-products": productReport("Productos menos vendidos", "bottom"),
	"sales-by-seller": defineReport<SalesBySellerRow>({
		label: "Ventas por vendedor",
		endpoint: "sales-by-seller",
		rowId: (row) => row.sellerId,
		columns: [
			{ header: "Vendedor", value: (row) => row.sellerName },
			{ header: "Ventas", value: (row) => row.salesCount, kind: "number" },
			{
				header: "Subtotal",
				value: (row) => Number(row.subtotal),
				kind: "money",
			},
			{
				header: "Descuentos",
				value: (row) => Number(row.discountTotal),
				kind: "money",
			},
			{
				header: "Total (sin IVA)",
				value: (row) => Number(row.total),
				kind: "money",
			},
		],
	}),
	"roi-by-entry": defineReport<RoiByEntryRow>({
		label: "Retorno de inversión",
		endpoint: "roi-by-entry",
		rowId: (row) => row.entryId,
		columns: [
			{
				header: "Fecha de entrada",
				value: (row) => formatBusinessDate(row.entryDate),
			},
			{ header: "Proveedor", value: (row) => row.supplierName },
			{ header: "Productos", value: (row) => row.productNames.join(", ") },
			{
				header: "Invertido",
				value: (row) => Number(row.invested),
				kind: "money",
			},
			{
				header: "Recuperado",
				value: (row) => Number(row.recovered),
				kind: "money",
			},
			{
				header: "% recuperado",
				value: (row) => Number(row.recoveredPercent),
				kind: "percent",
			},
			// BR-RPT-03: no recovery date means the entry has not paid back its cost yet.
			{
				header: "Recuperada el",
				value: (row) =>
					row.recoveredAt
						? formatBusinessDate(row.recoveredAt)
						: "No recuperado",
			},
			{
				header: "Días",
				// ASCII on purpose: jsPDF's built-in font drops characters outside Latin-1, such as "—".
				value: (row) => row.daysToRecover ?? "-",
				kind: "number",
			},
		],
	}),
};

export type ReportType = keyof typeof REPORTS;

const FORMATS: Record<ColumnKind, (value: number) => string> = {
	number: String,
	money: formatMoney,
	percent: (value) => `${value.toFixed(2)} %`,
};

/** A cell as shown on screen, in the PDF and in print. */
export function displayCell(value: Cell, kind: ColumnKind | undefined): string {
	return typeof value === "number" ? FORMATS[kind ?? "number"](value) : value;
}
