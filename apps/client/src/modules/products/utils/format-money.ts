const cordobas = new Intl.NumberFormat("es-NI", {
	style: "currency",
	currency: "NIO",
});

/** Formats an API money string (e.g. "450.50") as córdobas: "C$450.50". */
export function formatMoney(value: string | number): string {
	const n = Number(value);
	return Number.isNaN(n) ? String(value) : cordobas.format(n);
}
