/** Report days are counted in Nicaragua time (D-16), wherever the browser is. */
const BUSINESS_TIME_ZONE = "America/Managua";

/** Whole days as `YYYY-MM-DD`, both inclusive, as the API takes them. */
export interface ReportPeriod {
	from: string;
	to: string;
}

/** Today in Nicaragua, as `YYYY-MM-DD`. */
export function businessToday(now = new Date()): string {
	return new Intl.DateTimeFormat("en-CA", {
		timeZone: BUSINESS_TIME_ZONE,
	}).format(now);
}

function shiftDays(day: string, days: number): string {
	const date = new Date(`${day}T00:00:00Z`);
	date.setUTCDate(date.getUTCDate() + days);
	return date.toISOString().slice(0, 10);
}

const firstOfMonth = (day: string) => `${day.slice(0, 8)}01`;

export const PERIOD_PRESETS: {
	label: string;
	period: (today: string) => ReportPeriod;
}[] = [
	{
		label: "Este mes",
		period: (today) => ({ from: firstOfMonth(today), to: today }),
	},
	{
		label: "Mes anterior",
		period: (today) => {
			const to = shiftDays(firstOfMonth(today), -1);
			return { from: firstOfMonth(to), to };
		},
	},
	{
		label: "Últimos 90 días",
		period: (today) => ({ from: shiftDays(today, -89), to: today }),
	},
];

/** "2026-12-01" → "01/12/2026", without a Date so no time zone can shift the day. */
function formatDay(day: string): string {
	const [year, month, date] = day.split("-");
	return `${date}/${month}/${year}`;
}

export function formatPeriod({ from, to }: ReportPeriod): string {
	return `Periodo: ${formatDay(from)} al ${formatDay(to)}`;
}

const dateFormat = new Intl.DateTimeFormat("es-NI", {
	dateStyle: "medium",
	timeZone: BUSINESS_TIME_ZONE,
});

const dateTimeFormat = new Intl.DateTimeFormat("es-NI", {
	dateStyle: "medium",
	timeStyle: "short",
	timeZone: BUSINESS_TIME_ZONE,
});

/** An ISO instant as its day in Nicaragua, e.g. "5 mar 2026". */
export function formatBusinessDate(value: string): string {
	return dateFormat.format(new Date(value));
}

export function formatBusinessDateTime(value: number): string {
	return dateTimeFormat.format(value);
}
