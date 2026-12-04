import { IconChevronDown } from "@tabler/icons-react";
import { useMemo, useState } from "react";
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
import { useSuppliersPicker } from "@/modules/suppliers/hooks/use-suppliers.js";

interface SupplierPickerProps {
	value: string;
	onValueChange: (id: string) => void;
	id?: string;
	placeholder?: string;
	invalid?: boolean;
}

/** Active suppliers only (`GET /api/suppliers/picker`). */
export function SupplierPicker({
	value,
	onValueChange,
	id,
	placeholder = "Buscar proveedor…",
	invalid,
}: SupplierPickerProps) {
	const [open, setOpen] = useState(false);
	const [searchRaw, setSearchRaw] = useState("");
	const debouncedSearch = useDebounce(searchRaw, 300);
	const { data: suppliers = [], isFetching } =
		useSuppliersPicker(debouncedSearch);
	const [selectedName, setSelectedName] = useState("");

	const label = useMemo(
		() => suppliers.find((s) => s.id === value)?.name ?? selectedName,
		[suppliers, value, selectedName],
	);

	const commandValue = useCommandValue(suppliers.map((s) => s.id));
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
						"h-11 w-full cursor-pointer justify-between font-normal md:h-9",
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
						placeholder="Nombre o RUC…"
						value={searchRaw}
						onValueChange={setSearchRaw}
					/>
					<CommandList>
						<CommandEmpty>
							{isFetching ? "Cargando…" : "No hay proveedores activos."}
						</CommandEmpty>
						<CommandGroup>
							{suppliers.map((s) => (
								<CommandItem
									key={s.id}
									value={s.id}
									className={cn("cursor-pointer", s.id === value && "bg-muted")}
									onSelect={() => {
										onValueChange(s.id);
										setSelectedName(s.name);
										setOpen(false);
										setSearchRaw("");
									}}
								>
									<span className="truncate">
										{s.name}{" "}
										<span className="text-muted-foreground font-mono text-xs">
											{s.ruc}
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
