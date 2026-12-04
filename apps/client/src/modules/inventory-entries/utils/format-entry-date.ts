const dateFormat = new Intl.DateTimeFormat("es-NI", { dateStyle: "medium" });

/** Calendar day of an entry, e.g. "3 dic 2026". */
export function formatEntryDate(value: string): string {
	return dateFormat.format(new Date(value));
}
