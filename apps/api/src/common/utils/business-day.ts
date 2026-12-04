/** D-16: date filters use Nicaragua time (UTC−06:00, no daylight saving). */
const BUSINESS_UTC_OFFSET = "-06:00";

/** `YYYY-MM-DD` (or an ISO string starting with it) → a date range covering that whole local day span. */
export function businessDayRange(from?: string, to?: string) {
	return {
		gte: from
			? new Date(`${from.slice(0, 10)}T00:00:00.000${BUSINESS_UTC_OFFSET}`)
			: undefined,
		lte: to
			? new Date(`${to.slice(0, 10)}T23:59:59.999${BUSINESS_UTC_OFFSET}`)
			: undefined,
	};
}
