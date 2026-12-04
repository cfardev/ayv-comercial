import {
	IconArrowDown,
	IconArrowsSort,
	IconArrowUp,
} from "@tabler/icons-react";
import { Link } from "react-router-dom";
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
import type { InventoryMovement, ReferenceType } from "../types/api.js";
import {
	formatMovementDate,
	MOVEMENT_TYPE_LABELS,
	REFERENCE_TYPE_LABELS,
	referencePath,
} from "../utils/movement-labels.js";

interface MovementsTableProps {
	items: InventoryMovement[];
	isLoading: boolean;
	sortBy?: string;
	sortOrder?: "asc" | "desc";
	onSort?: (column: string) => void;
	/** Whether the user may open the entry or sale screen; otherwise the reference is plain text. */
	canOpenReference: (type: ReferenceType) => boolean;
}

interface SortableHeadProps {
	label: string;
	column: string;
	sortBy?: string;
	sortOrder?: "asc" | "desc";
	onSort?: (column: string) => void;
}

function SortableHead({
	label,
	column,
	sortBy,
	sortOrder,
	onSort,
}: SortableHeadProps) {
	const isActive = sortBy === column;
	return (
		<TableHead>
			<Button
				type="button"
				variant="ghost"
				size="sm"
				className="cursor-pointer -ml-3 h-auto p-2 hover:bg-transparent"
				onClick={() => onSort?.(column)}
			>
				<span>{label}</span>
				<span className="ml-1 opacity-60">
					{isActive ? (
						sortOrder === "asc" ? (
							<IconArrowUp className="size-3.5" />
						) : (
							<IconArrowDown className="size-3.5" />
						)
					) : (
						<IconArrowsSort className="size-3.5" />
					)}
				</span>
			</Button>
		</TableHead>
	);
}

function MovementTypeChip({ movement }: { movement: InventoryMovement }) {
	return (
		<Badge variant={movement.type === "ENTRY" ? "default" : "destructive"}>
			{MOVEMENT_TYPE_LABELS[movement.type]}
		</Badge>
	);
}

function Reference({
	movement,
	canOpen,
}: {
	movement: InventoryMovement;
	canOpen: boolean;
}) {
	const label = `${REFERENCE_TYPE_LABELS[movement.referenceType]} #${movement.referenceId.slice(-8)}`;
	if (!canOpen) {
		return <span className="text-muted-foreground text-sm">{label}</span>;
	}
	return (
		<Link
			to={referencePath(movement)}
			className="text-primary text-sm font-medium underline-offset-4 hover:underline"
		>
			{label}
		</Link>
	);
}

function QuantityChange({ movement }: { movement: InventoryMovement }) {
	return (
		<span className="tabular-nums">
			{movement.previousQuantity} → {movement.newQuantity}
		</span>
	);
}

export function MovementsTable({
	items,
	isLoading,
	sortBy,
	sortOrder,
	onSort,
	canOpenReference,
}: MovementsTableProps) {
	if (isLoading) {
		return (
			<div className="flex flex-col gap-2">
				{["sk-1", "sk-2", "sk-3"].map((key) => (
					<Skeleton key={key} className="h-16 w-full" />
				))}
			</div>
		);
	}

	if (items.length === 0) {
		return (
			<p className="text-muted-foreground rounded-lg border py-10 text-center text-sm">
				No se encontraron movimientos con los filtros seleccionados.
			</p>
		);
	}

	const sortProps = { sortBy, sortOrder, onSort };

	return (
		<>
			<ul className="flex flex-col gap-3 md:hidden">
				{items.map((item) => (
					<li
						key={item.id}
						className="flex flex-col gap-1 rounded-lg border p-4 text-sm"
					>
						<span className="flex items-start justify-between gap-3">
							<span className="font-semibold leading-tight">
								{item.productName}
							</span>
							<MovementTypeChip movement={item} />
						</span>
						<span className="text-muted-foreground">
							{item.warehouseName} · {item.productCode}
						</span>
						<span>
							{item.quantity} u. · Existencias{" "}
							<QuantityChange movement={item} />
						</span>
						<span className="text-muted-foreground text-xs">
							{formatMovementDate(item.createdAt)} · {item.userFullName}
						</span>
						<Reference
							movement={item}
							canOpen={canOpenReference(item.referenceType)}
						/>
					</li>
				))}
			</ul>

			<div className="hidden rounded-md border md:block">
				<Table>
					<TableHeader>
						<TableRow>
							<SortableHead label="Fecha" column="createdAt" {...sortProps} />
							<SortableHead
								label="Producto"
								column="productName"
								{...sortProps}
							/>
							<TableHead>Bodega</TableHead>
							<TableHead>Tipo</TableHead>
							<SortableHead label="Cantidad" column="quantity" {...sortProps} />
							<TableHead>Anterior → nuevo</TableHead>
							<TableHead>Usuario</TableHead>
							<TableHead>Referencia</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{items.map((item) => (
							<TableRow key={item.id}>
								<TableCell className="text-muted-foreground whitespace-nowrap text-sm">
									{formatMovementDate(item.createdAt)}
								</TableCell>
								<TableCell>
									<p className="max-w-[200px] truncate font-medium">
										{item.productName}
									</p>
									<p className="text-muted-foreground font-mono text-xs">
										{item.productCode}
									</p>
								</TableCell>
								<TableCell>{item.warehouseName}</TableCell>
								<TableCell>
									<MovementTypeChip movement={item} />
								</TableCell>
								<TableCell className="tabular-nums">{item.quantity}</TableCell>
								<TableCell>
									<QuantityChange movement={item} />
								</TableCell>
								<TableCell className="text-sm">{item.userFullName}</TableCell>
								<TableCell>
									<Reference
										movement={item}
										canOpen={canOpenReference(item.referenceType)}
									/>
								</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
			</div>
		</>
	);
}
