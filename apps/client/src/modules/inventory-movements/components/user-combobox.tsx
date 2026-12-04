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
import { cn } from "@/lib/utils";
import { useMovementUsers } from "../hooks/use-inventory-movements.js";

interface UserComboboxProps {
	value: string;
	onValueChange: (id: string) => void;
	disabled?: boolean;
}

/** Users who wrote movements; the list is short, so cmdk filters it locally. */
export function UserCombobox({
	value,
	onValueChange,
	disabled,
}: UserComboboxProps) {
	const [open, setOpen] = useState(false);
	const { data: options = [], isFetching } = useMovementUsers();
	const selectedLabel = options.find((item) => item.id === value)?.fullName;

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<Button
					type="button"
					variant="outline"
					aria-expanded={open}
					disabled={disabled}
					className={cn(
						"w-full cursor-pointer justify-between font-normal",
						!value ? "text-muted-foreground" : "",
					)}
				>
					<span className="truncate">
						{selectedLabel ?? "Todos los usuarios"}
					</span>
					<IconChevronDown className="size-4 shrink-0 opacity-50" />
				</Button>
			</PopoverTrigger>
			<PopoverContent
				className="w-[var(--radix-popover-trigger-width)] p-0"
				align="start"
			>
				<Command>
					<CommandInput placeholder="Buscar usuario..." />
					<CommandList>
						<CommandEmpty>
							{isFetching ? "Cargando..." : "No hay usuarios."}
						</CommandEmpty>
						<CommandGroup>
							{options.map((item) => (
								<CommandItem
									key={item.id}
									value={`${item.fullName} ${item.id}`}
									className={cn(
										"cursor-pointer",
										item.id === value && "bg-muted",
									)}
									onSelect={() => {
										onValueChange(item.id);
										setOpen(false);
									}}
								>
									<span className="truncate">{item.fullName}</span>
								</CommandItem>
							))}
						</CommandGroup>
					</CommandList>
				</Command>
			</PopoverContent>
		</Popover>
	);
}
