import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	Command,
	CommandInput,
	CommandItem,
	CommandList,
} from "@/components/ui/command";
import { useCommandValue } from "./use-command-value.js";

(
	globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function Picker({
	items,
	onSelect,
}: {
	items: string[];
	onSelect: (item: string) => void;
}) {
	const commandValue = useCommandValue(items);
	return (
		<Command shouldFilter={false} {...commandValue}>
			<CommandInput placeholder="Buscar" />
			<CommandList>
				{items.map((item) => (
					<CommandItem key={item} value={item} onSelect={() => onSelect(item)}>
						{item}
					</CommandItem>
				))}
			</CommandList>
		</Command>
	);
}

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
	container = document.createElement("div");
	document.body.append(container);
	root = createRoot(container);
});

afterEach(() => {
	act(() => root.unmount());
	container.remove();
});

function pressEnter() {
	const input = container.querySelector("input");
	act(() => {
		input?.dispatchEvent(
			new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
		);
	});
}

describe("useCommandValue", () => {
	it("Enter picks the first result after a new search replaces the list", async () => {
		const onSelect = vi.fn();
		await act(async () => {
			root.render(
				<Picker items={["cocina", "lavadora"]} onSelect={onSelect} />,
			);
		});
		await act(async () => {
			root.render(<Picker items={["freidora"]} onSelect={onSelect} />);
		});

		pressEnter();

		expect(onSelect).toHaveBeenCalledWith("freidora");
	});
});
