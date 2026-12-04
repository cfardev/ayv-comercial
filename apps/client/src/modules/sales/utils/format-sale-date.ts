const dateTimeFormat = new Intl.DateTimeFormat("es-NI", {
	dateStyle: "medium",
	timeStyle: "short",
});

/** When a sale was registered, e.g. "3 dic 2026, 2:15 p. m.". */
export function formatSaleDate(value: string): string {
	return dateTimeFormat.format(new Date(value));
}
