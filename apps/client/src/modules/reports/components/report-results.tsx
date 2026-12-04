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
	const { headers, kinds, rows, bars } = report.table;
	return (
		<section className="flex min-w-0 flex-col gap-4">
			<div>
				<h2 className="text-lg font-semibold">{REPORTS[report.type].label}</h2>
				<p className="text-muted-foreground text-sm">
					{formatPeriod(report.period)}
				</p>
			</div>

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
