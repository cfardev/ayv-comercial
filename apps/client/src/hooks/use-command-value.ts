import { useState } from "react";

/**
 * Controlled highlight for a cmdk `<Command shouldFilter={false}>` fed by server search.
 * cmdk keeps the old highlighted value when async results replace the list, so Enter
 * picks nothing; this keeps the highlight on a listed item (the first one by default).
 */
export function useCommandValue(itemValues: string[]) {
	const [value, setValue] = useState("");
	return {
		value: itemValues.includes(value) ? value : (itemValues[0] ?? ""),
		onValueChange: setValue,
	};
}
