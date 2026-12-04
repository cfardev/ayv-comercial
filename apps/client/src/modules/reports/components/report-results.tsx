import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import type { GeneratedReport } from "../utils/export-report.js";
import {
	displayCell,
	REPORTS,
	type ReportTable,
} from "../utils/report-definitions.js";
import { formatPeriod } from "../utils/report-period.js";

/** Plain CSS bars, so no chart library is needed. */
function UnitsChart({ bars }: { bars: NonNullable<ReportTable["bars"]> }) {
	const max = Math.max(1, ...bars.map((bar) => bar.value));
	return (
		<figure className="rounded-md border p-4">
			<figcaption className="text-muted-foreground mb-3 text-sm">
				Unidades vendidas
			</figcaption>
			<ul className="flex flex-col gap-2">
				{bars.map((bar) => (
					<li
						key={bar.id}
						className="grid grid-cols-[minmax(0,7rem)_1fr_2.5rem] items-center gap-2 text-sm sm:grid-cols-[minmax(0,14rem)_1fr_3rem]"
					>
						<span className="truncate" title={bar.label}>
							{bar.label}
						</span>
						<span className="bg-muted h-3 rounded-sm" aria-hidden="true">
							<span
								className="bg-primary block h-full rounded-sm"
								style={{ width: `${(bar.value / max) * 100}%` }}
							/>
						</span>
						<span className="text-right tabular-nums">{bar.value}</span>
					</li>
				))}
			</ul>
		</figure>
	);
}

export function ReportResults({ report }: { report: GeneratedReport }) {
	const { headers, kinds } = report.table;
	const { label, previewRows } = REPORTS[report.type];
	// Keyed by generation, so a new report starts collapsed again.
	const generation = `${report.type}|${report.period.from}|${report.period.to}|${report.generatedAt}`;
	const [expanded, setExpanded] = useState<string | null>(null);
	const total = report.table.rows.length;
	const shown =
		previewRows && expanded !== generation
			? Math.min(previewRows, total)
			: total;
	const rows = report.table.rows.slice(0, shown);
	const bars = report.table.bars?.slice(0, shown);
	return (
		<section className="flex min-w-0 flex-col gap-4">
			<div>
				<h2 className="text-lg font-semibold">{label}</h2>
				<p className="text-muted-foreground text-sm">
					{formatPeriod(report.period)}
				</p>
			</div>

			{shown < total && (
				<div className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2">
					<p className="text-sm">
						Mostrando {shown} de {total}. Exportar e imprimir incluyen todos.
					</p>
					<Button
						type="button"
						variant="outline"
						className="h-11 cursor-pointer md:h-9"
						onClick={() => setExpanded(generation)}
					>
						Ver todos
					</Button>
				</div>
			)}

			{rows.length === 0 ? (
				<p className="text-muted-foreground rounded-lg border py-10 text-center text-sm">
					Sin datos en el periodo seleccionado
				</p>
			) : (
				<>
					{bars && <UnitsChart bars={bars} />}
					<div className="rounded-md border">
						<Table>
							<TableHeader>
								<TableRow>
									{headers.map((header, i) => (
										<TableHead
											key={header}
											className={kinds[i] ? "text-right" : undefined}
										>
											{header}
										</TableHead>
									))}
								</TableRow>
							</TableHeader>
							<TableBody>
								{rows.map((row) => (
									<TableRow key={row.id}>
										{row.cells.map((cell, i) => (
											<TableCell
												key={headers[i]}
												className={
													kinds[i] ? "text-right tabular-nums" : undefined
												}
											>
												{displayCell(cell, kinds[i])}
											</TableCell>
										))}
									</TableRow>
								))}
							</TableBody>
						</Table>
					</div>
				</>
			)}
		</section>
	);
}
