import { IconEdit, IconRefresh, IconTrash } from "@tabler/icons-react";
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
import type { Supplier } from "../types/api.js";

interface SuppliersTableProps {
	suppliers: Supplier[];
	onEdit: (supplier: Supplier) => void;
	onDeactivate: (supplier: Supplier) => void;
	onReactivate: (supplier: Supplier) => void;
	isLoading?: boolean;
}

// Mobile first: RUC, contact and phone collapse into the first column on narrow screens.
const HIDE_SM = "hidden sm:table-cell";
const HIDE_MD = "hidden md:table-cell";
const CELL_CLASSES = ["", HIDE_SM, HIDE_MD, HIDE_MD, "", ""];
const COL_COUNT = CELL_CLASSES.length;

function SuppliersTableHead() {
	return (
		<TableRow>
			<TableHead>Proveedor</TableHead>
			<TableHead className={HIDE_SM}>RUC</TableHead>
			<TableHead className={HIDE_MD}>Contacto</TableHead>
			<TableHead className={HIDE_MD}>Teléfono</TableHead>
			<TableHead>Estado</TableHead>
			<TableHead>Acciones</TableHead>
		</TableRow>
	);
}

export function SuppliersTable({
	suppliers,
	onEdit,
	onDeactivate,
	onReactivate,
	isLoading,
}: SuppliersTableProps) {
	if (isLoading) {
		return (
			<div className="overflow-x-auto rounded-md border">
				<Table>
					<TableHeader>
						<SuppliersTableHead />
					</TableHeader>
					<TableBody>
						{Array.from({ length: 5 }).map((_, index) => (
							// biome-ignore lint/suspicious/noArrayIndexKey: skeleton rows
							<TableRow key={index}>
								{CELL_CLASSES.map((className, cellIndex) => (
									// biome-ignore lint/suspicious/noArrayIndexKey: skeleton cells
									<TableCell key={cellIndex} className={className}>
										<Skeleton className="h-4 w-full" />
									</TableCell>
								))}
							</TableRow>
						))}
					</TableBody>
				</Table>
			</div>
		);
	}

	if (suppliers.length === 0) {
		return (
			<div className="overflow-x-auto rounded-md border">
				<Table>
					<TableHeader>
						<SuppliersTableHead />
					</TableHeader>
					<TableBody>
						<TableRow>
							<TableCell
								colSpan={COL_COUNT}
								className="py-8 text-center text-muted-foreground"
							>
								No se encontraron proveedores.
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
				<TableHeader>
					<SuppliersTableHead />
				</TableHeader>
				<TableBody>
					{suppliers.map((supplier) => (
						<TableRow key={supplier.id}>
							<TableCell>
								<div className="flex flex-col gap-1">
									<span className="font-medium">{supplier.name}</span>
									<span className="text-sm text-muted-foreground sm:hidden">
										RUC {supplier.ruc}
									</span>
									{supplier.contactName || supplier.phone ? (
										<span className="text-sm text-muted-foreground md:hidden">
											{[supplier.contactName, supplier.phone]
												.filter(Boolean)
												.join(" · ")}
										</span>
									) : null}
									{supplier.email ? (
										<span className="text-sm text-muted-foreground">
											{supplier.email}
										</span>
									) : null}
								</div>
							</TableCell>
							<TableCell className={HIDE_SM}>{supplier.ruc}</TableCell>
							<TableCell className={HIDE_MD}>
								{supplier.contactName || "—"}
							</TableCell>
							<TableCell className={HIDE_MD}>{supplier.phone || "—"}</TableCell>
							<TableCell>
								<Badge variant={supplier.status ? "default" : "destructive"}>
									{supplier.status ? "Activo" : "Inactivo"}
								</Badge>
							</TableCell>
							<TableCell>
								<div className="flex gap-2">
									<Button
										variant="default"
										size="sm"
										className="cursor-pointer bg-blue-700 text-white hover:bg-blue-800"
										aria-label={`Editar ${supplier.name}`}
										onClick={() => onEdit(supplier)}
									>
										<IconEdit className="h-4 w-4" />
										<span className="hidden sm:inline">Editar</span>
									</Button>
									{supplier.status ? (
										<Button
											variant="default"
											size="sm"
											className="cursor-pointer bg-red-700 text-white hover:bg-red-800"
											aria-label={`Desactivar ${supplier.name}`}
											onClick={() => onDeactivate(supplier)}
										>
											<IconTrash className="h-4 w-4" />
											<span className="hidden sm:inline">Desactivar</span>
										</Button>
									) : (
										<Button
											variant="default"
											size="sm"
											className="cursor-pointer bg-green-700 text-white hover:bg-green-800"
											aria-label={`Reactivar ${supplier.name}`}
											onClick={() => onReactivate(supplier)}
										>
											<IconRefresh className="h-4 w-4" />
											<span className="hidden sm:inline">Reactivar</span>
										</Button>
									)}
								</div>
							</TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>
		</div>
	);
}
