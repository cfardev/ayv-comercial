import {
	IconFileSpreadsheet,
	IconFileText,
	IconPrinter,
} from "@tabler/icons-react";
import { useState } from "react";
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
import { Skeleton } from "@/components/ui/skeleton";
import { ReportResults } from "@/modules/reports/components/report-results.js";
import {
	type ReportRequest,
	useReport,
} from "@/modules/reports/hooks/use-report.js";
import {
	type ExportFormat,
	exportReport,
} from "@/modules/reports/utils/export-report.js";
import {
	REPORTS,
	type ReportType,
} from "@/modules/reports/utils/report-definitions.js";
import {
	businessToday,
	PERIOD_PRESETS,
} from "@/modules/reports/utils/report-period.js";

const EXPORTS: {
	format: ExportFormat;
	label: string;
	icon: typeof IconFileText;
}[] = [
	{ format: "pdf", label: "Exportar PDF", icon: IconFileText },
	{ format: "excel", label: "Exportar Excel", icon: IconFileSpreadsheet },
	{ format: "print", label: "Imprimir", icon: IconPrinter },
];

const sameRequest = (a: ReportRequest, b: ReportRequest | null) =>
	JSON.stringify(a) === JSON.stringify(b);

/** RF-11, ADMIN only (`reports:read`, enforced by the route through the menu). */
export function ReportsPage() {
	const today = businessToday();
	const [type, setType] = useState<ReportType>("top-products");
	const [period, setPeriod] = useState(() => PERIOD_PRESETS[0].period(today));
	const [request, setRequest] = useState<ReportRequest | null>(null);
	const report = useReport(request);

	const validPeriod = Boolean(
		period.from && period.to && period.from <= period.to,
	);
	const generated =
		request && report.data
			? { ...request, table: report.data, generatedAt: report.dataUpdatedAt }
			: null;
	const canExport = Boolean(generated?.table.rows.length) && !report.isFetching;

	function generate() {
		const next = { type, period };
		if (sameRequest(next, request)) void report.refetch();
		else setRequest(next);
	}

	return (
		<div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
			<div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
				<div>
					<h1 className="text-2xl font-semibold tracking-tight">Reportes</h1>
					<p className="text-muted-foreground text-sm">
						Elige el reporte y el periodo, y presiona «Generar».
					</p>
				</div>
				<div className="flex flex-wrap gap-2">
					{EXPORTS.map(({ format, label, icon: Icon }) => (
						<Button
							key={format}
							type="button"
							variant="outline"
							className="h-11 cursor-pointer gap-2 md:h-9"
							disabled={!canExport}
							onClick={() => generated && exportReport(format, generated)}
						>
							<Icon className="size-4" />
							{label}
						</Button>
					))}
				</div>
			</div>

			<div className="flex flex-col gap-3">
				<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
					<Select
						value={type}
						onValueChange={(value) => setType(value as ReportType)}
					>
						<SelectTrigger
							aria-label="Reporte"
							className="w-full cursor-pointer data-[size=default]:h-11 md:data-[size=default]:h-9"
						>
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{Object.entries(REPORTS).map(([value, { label }]) => (
								<SelectItem
									key={value}
									value={value}
									className="cursor-pointer"
								>
									{label}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
					<div className="flex items-center gap-2">
						<Label
							htmlFor="reports-from"
							className="text-muted-foreground w-12 shrink-0 font-normal"
						>
							Desde
						</Label>
						<Input
							id="reports-from"
							type="date"
							className="h-11 md:h-9"
							value={period.from}
							onChange={(e) => setPeriod({ ...period, from: e.target.value })}
						/>
					</div>
					<div className="flex items-center gap-2">
						<Label
							htmlFor="reports-to"
							className="text-muted-foreground w-12 shrink-0 font-normal"
						>
							Hasta
						</Label>
						<Input
							id="reports-to"
							type="date"
							className="h-11 md:h-9"
							value={period.to}
							onChange={(e) => setPeriod({ ...period, to: e.target.value })}
						/>
					</div>
					<Button
						type="button"
						className="h-11 cursor-pointer md:h-9"
						disabled={!validPeriod || report.isFetching}
						onClick={generate}
					>
						{report.isFetching ? "Generando..." : "Generar"}
					</Button>
				</div>
				<div className="flex flex-wrap items-center gap-2">
					{PERIOD_PRESETS.map((preset) => {
						const presetPeriod = preset.period(today);
						const active =
							presetPeriod.from === period.from &&
							presetPeriod.to === period.to;
						return (
							<Button
								key={preset.label}
								type="button"
								size="sm"
								variant={active ? "secondary" : "outline"}
								aria-pressed={active}
								className="h-9 cursor-pointer md:h-8"
								onClick={() => setPeriod(presetPeriod)}
							>
								{preset.label}
							</Button>
						);
					})}
					{!validPeriod && (
						<p className="text-destructive text-sm">
							Elige las dos fechas; «Desde» no puede ser posterior a «Hasta».
						</p>
					)}
				</div>
			</div>

			{report.isError ? (
				<p className="text-destructive rounded-lg border py-10 text-center text-sm">
					{report.error.message}
				</p>
			) : generated ? (
				<ReportResults report={generated} />
			) : request ? (
				<div className="flex flex-col gap-2">
					{["sk-1", "sk-2", "sk-3"].map((key) => (
						<Skeleton key={key} className="h-12 w-full" />
					))}
				</div>
			) : (
				<p className="text-muted-foreground rounded-lg border py-10 text-center text-sm">
					Elige un reporte y un periodo, y presiona «Generar».
				</p>
			)}
		</div>
	);
}
