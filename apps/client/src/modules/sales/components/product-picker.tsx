import { IconPlus } from "@tabler/icons-react";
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
import { useStock } from "@/modules/inventory-stock/hooks/use-stock.js";
import type { StockItem } from "@/modules/inventory-stock/types/api.js";
import { formatMoney } from "@/modules/products/utils/format-money.js";

/** Searches active products (`GET /api/stock`) showing price and stock per warehouse. */
export function ProductPicker({
	onSelect,
}: {
	onSelect: (product: StockItem) => void;
}) {
	const [open, setOpen] = useState(false);
	const [searchRaw, setSearchRaw] = useState("");
	const debouncedSearch = useDebounce(searchRaw, 300);
	const { data, isFetching } = useStock({
		search: debouncedSearch || undefined,
		limit: 10,
	});
	const products = data?.data ?? [];

	const commandValue = useCommandValue(
		products.filter((p) => p.stockTotal > 0).map((p) => p.id),
	);
	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<Button
					type="button"
					variant="outline"
					aria-expanded={open}
					className="h-11 w-full cursor-pointer gap-2 md:h-9 md:w-fit"
				>
					<IconPlus className="size-4" />
					Agregar producto
				</Button>
			</PopoverTrigger>
			<PopoverContent
				className="w-[var(--radix-popover-trigger-width)] p-0 md:w-[28rem]"
				align="start"
			>
				<Command shouldFilter={false} {...commandValue}>
					<CommandInput
						placeholder="Nombre, marca o código…"
						value={searchRaw}
						onValueChange={setSearchRaw}
					/>
					<CommandList>
						<CommandEmpty>
							{isFetching ? "Cargando…" : "No hay productos."}
						</CommandEmpty>
						<CommandGroup>
							{products.map((p) => (
								<CommandItem
									key={p.id}
									value={p.id}
									disabled={p.stockTotal === 0}
									className="cursor-pointer"
									onSelect={() => {
										onSelect(p);
										setOpen(false);
										setSearchRaw("");
									}}
								>
									<span className="flex min-w-0 flex-1 flex-col gap-0.5">
										<span className="flex items-start justify-between gap-2">
											<span className="truncate font-medium">{p.name}</span>
											<span className="shrink-0 tabular-nums">
												{formatMoney(p.price)}
											</span>
										</span>
										<span className="text-muted-foreground text-xs">
											{p.stockTotal === 0
												? "Sin existencias"
												: p.stocks
														.map((s) => `${s.warehouseName}: ${s.quantity}`)
														.join(" · ")}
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
