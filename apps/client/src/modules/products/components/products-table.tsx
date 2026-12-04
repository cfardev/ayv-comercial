import {
	IconCurrencyDollar,
	IconEdit,
	IconRefresh,
	IconTrash,
} from "@tabler/icons-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import type { Product } from "../types/api.js";
import { formatMoney } from "../utils/format-money.js";

interface ProductsTableProps {
	products: Product[];
	onEdit: (product: Product) => void;
	onDeactivate: (product: Product) => void;
	onReactivate: (product: Product) => void;
	onUpdatePricing?: (product: Product) => void;
	canEdit: boolean;
	canDeactivate: boolean;
	canReactivate: boolean;
	canUpdatePricing?: boolean;
	canViewCost?: boolean;
	isLoading?: boolean;
}

/** Columns hidden below `md` so the table stays usable at 375 px (RNF-2). */
const DESKTOP_ONLY = "hidden md:table-cell";

function TableHeadRow({
	warehouseNames,
	showCost,
}: {
	warehouseNames: string[];
	showCost: boolean;
}) {
	return (
		<TableRow>
			<TableHead className={`w-[72px] ${DESKTOP_ONLY}`}>Imagen</TableHead>
			<TableHead>Producto</TableHead>
			<TableHead className={DESKTOP_ONLY}>Marca</TableHead>
			{warehouseNames.map((name) => (
				<TableHead key={name} className={`text-right ${DESKTOP_ONLY}`}>
					{name}
				</TableHead>
			))}
			<TableHead className="text-right">
				Total
				{warehouseNames.length > 0 ? (
					<span className="block text-xs font-normal md:hidden">
						{warehouseNames.join(" / ")}
					</span>
				) : null}
			</TableHead>
			<TableHead className="text-right">Precio</TableHead>
			{showCost && (
				<TableHead className={`text-right ${DESKTOP_ONLY}`}>Costo</TableHead>
			)}
			<TableHead className={`w-[90px] ${DESKTOP_ONLY}`}>Estado</TableHead>
			<TableHead>Acciones</TableHead>
		</TableRow>
	);
}

export function ProductsTable({
	products,
	onEdit,
	onDeactivate,
	onReactivate,
	onUpdatePricing,
	canEdit,
	canDeactivate,
	canReactivate,
	canUpdatePricing = false,
	canViewCost = false,
	isLoading,
}: ProductsTableProps) {
	// Every product carries one stock entry per warehouse, in the same order.
	const warehouseNames = products[0]?.stocks.map((s) => s.warehouseName) ?? [];
	const colCount = 7 + warehouseNames.length + (canViewCost ? 1 : 0);
	const header = (
		<TableHeader>
			<TableHeadRow warehouseNames={warehouseNames} showCost={canViewCost} />
		</TableHeader>
	);

	if (isLoading) {
		return (
			<div className="overflow-x-auto rounded-md border">
				<Table>
					{header}
					<TableBody>
						{Array.from({ length: 5 }).map((_, i) => (
							// biome-ignore lint/suspicious/noArrayIndexKey: skeleton rows
							<TableRow key={i}>
								<TableCell colSpan={colCount}>
									<Skeleton className="h-4 w-full" />
								</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
			</div>
		);
	}

	if (products.length === 0) {
		return (
			<div className="overflow-x-auto rounded-md border">
				<Table>
					{header}
					<TableBody>
						<TableRow>
							<TableCell
								colSpan={colCount}
								className="text-center text-muted-foreground py-8"
							>
								No se encontraron productos.
							</TableCell>
						</TableRow>
					</TableBody>
				</Table>
			</div>
		);
	}

	return (
		<div className="overflow-x-auto rounded-md border">
			<Table>
				{header}
				<TableBody>
					{products.map((product) => {
						const thumb = product.images[0]?.url;
						return (
							<TableRow key={product.id}>
								<TableCell className={DESKTOP_ONLY}>
									{thumb ? (
										<img
											src={thumb}
											alt=""
											className="size-12 rounded-md object-cover"
										/>
									) : (
										<div className="size-12 rounded-md bg-muted" />
									)}
								</TableCell>
								<TableCell className="max-w-[150px] md:max-w-[220px]">
									<p className="truncate font-medium">{product.name}</p>
									<p className="font-mono text-xs text-muted-foreground">
										{product.barcode}
									</p>
									{!product.status ? (
										<Badge variant="secondary" className="mt-1 md:hidden">
											Inactivo
										</Badge>
									) : null}
								</TableCell>
								<TableCell
									className={`max-w-[160px] truncate text-muted-foreground ${DESKTOP_ONLY}`}
								>
									{product.brandName}
								</TableCell>
								{product.stocks.map((stock) => (
									<TableCell
										key={stock.warehouseId}
										className={`text-right tabular-nums ${DESKTOP_ONLY}`}
									>
										{stock.quantity}
									</TableCell>
								))}
								<TableCell className="text-right tabular-nums">
									{product.stockTotal}
									<span className="block text-xs whitespace-nowrap text-muted-foreground md:hidden">
										{product.stocks.map((s) => s.quantity).join(" / ")}
									</span>
								</TableCell>
								<TableCell className="text-right tabular-nums">
									{formatMoney(product.price)}
								</TableCell>
								{canViewCost && (
									<TableCell
										className={`text-right tabular-nums ${DESKTOP_ONLY}`}
									>
										{product.cost !== undefined
											? formatMoney(product.cost)
											: "—"}
									</TableCell>
								)}
								<TableCell className={DESKTOP_ONLY}>
									{product.status ? (
										<Badge variant="default">Activo</Badge>
									) : (
										<Badge variant="secondary">Inactivo</Badge>
									)}
								</TableCell>
								<TableCell>
									<div className="flex gap-1">
										{canEdit ? (
											<Button
												type="button"
												variant="ghost"
												size="icon"
												className="cursor-pointer"
												onClick={() => onEdit(product)}
												aria-label="Editar"
												title="Editar"
											>
												<IconEdit className="size-4" />
											</Button>
										) : null}
										{canUpdatePricing && product.status ? (
											<Button
												type="button"
												variant="ghost"
												size="icon"
												className="cursor-pointer"
												onClick={() => onUpdatePricing?.(product)}
												aria-label="Cambiar precio"
												title="Cambiar precio"
											>
												<IconCurrencyDollar className="size-4" />
											</Button>
										) : null}
										{canDeactivate && product.status ? (
											<Button
												type="button"
												variant="ghost"
												size="icon"
												className="cursor-pointer text-destructive"
												onClick={() => onDeactivate(product)}
												aria-label="Desactivar"
												title="Desactivar"
											>
												<IconTrash className="size-4" />
											</Button>
										) : null}
										{canReactivate && !product.status ? (
											<Button
												type="button"
												variant="ghost"
												size="icon"
												className="cursor-pointer"
												onClick={() => onReactivate(product)}
												aria-label="Reactivar"
												title="Reactivar"
											>
												<IconRefresh className="size-4" />
											</Button>
										) : null}
									</div>
								</TableCell>
							</TableRow>
						);
					})}
				</TableBody>
			</Table>
		</div>
	);
}
