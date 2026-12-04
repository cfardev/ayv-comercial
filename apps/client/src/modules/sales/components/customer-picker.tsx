import { IconChevronDown } from "@tabler/icons-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Command,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
} from "@/components/ui/command";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import { useCommandValue } from "@/hooks/use-command-value.js";
import { useDebounce } from "@/hooks/use-debounce.js";
import { cn } from "@/lib/utils";
import type { Customer } from "@/modules/customers/types/api.js";
import { useCustomerSearch } from "../hooks/use-sales.js";

interface CustomerPickerProps {
	value: string;
	onSelect: (customer: Customer) => void;
	/** Name to show for a value picked elsewhere (a sale being corrected, a new customer). */
	fallbackLabel?: string;
	id?: string;
	placeholder?: string;
	invalid?: boolean;
}

/** Active customers only (`GET /api/customers/search`). */
export function CustomerPicker({
	value,
	onSelect,
	fallbackLabel = "",
	id,
	placeholder = "Buscar cliente…",
	invalid,
}: CustomerPickerProps) {
	const [open, setOpen] = useState(false);
	const [searchRaw, setSearchRaw] = useState("");
	const debouncedSearch = useDebounce(searchRaw, 300);
	const { data: customers = [], isFetching } =
		useCustomerSearch(debouncedSearch);
	const [selectedName, setSelectedName] = useState("");
	const label =
		customers.find((c) => c.id === value)?.name ||
		selectedName ||
		fallbackLabel;

	const commandValue = useCommandValue(customers.map((c) => c.id));
	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<Button
					id={id}
					type="button"
					variant="outline"
					aria-expanded={open}
					aria-invalid={invalid}
					className={cn(
						"h-11 w-full min-w-0 cursor-pointer justify-between font-normal md:h-9",
						!value && "text-muted-foreground",
					)}
				>
					<span className="truncate">{value ? label : placeholder}</span>
					<IconChevronDown className="size-4 shrink-0 opacity-50" />
				</Button>
			</PopoverTrigger>
			<PopoverContent
				className="w-[var(--radix-popover-trigger-width)] p-0"
				align="start"
			>
				<Command shouldFilter={false} {...commandValue}>
					<CommandInput
						placeholder="Nombre, cédula, RUC o teléfono…"
						value={searchRaw}
						onValueChange={setSearchRaw}
					/>
					<CommandList>
						<CommandEmpty>
							{isFetching ? "Cargando…" : "No hay clientes activos."}
						</CommandEmpty>
						<CommandGroup>
							{customers.map((c) => (
								<CommandItem
									key={c.id}
									value={c.id}
									className={cn("cursor-pointer", c.id === value && "bg-muted")}
									onSelect={() => {
										onSelect(c);
										setSelectedName(c.name);
										setOpen(false);
										setSearchRaw("");
									}}
								>
									<span className="flex min-w-0 flex-col">
										<span className="truncate">{c.name}</span>
										<span className="text-muted-foreground truncate text-xs">
											{[c.idCard ?? c.ruc, c.phone].filter(Boolean).join(" · ")}
										</span>
									</span>
								</CommandItem>
							))}
						</CommandGroup>
					</CommandList>
				</Command>
			</PopoverContent>
		</Popover>
	);
}
