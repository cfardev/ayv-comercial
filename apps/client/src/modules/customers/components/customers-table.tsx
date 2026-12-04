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
import { CUSTOMER_TYPE_LABELS, type Customer } from "../types/api.js";

/** An action whose callback is missing (no permission) is not rendered. */
interface CustomerActionsProps {
	onEdit?: (customer: Customer) => void;
	onDeactivate?: (customer: Customer) => void;
	onReactivate?: (customer: Customer) => void;
}

interface CustomersTableProps extends CustomerActionsProps {
	customers: Customer[];
	isLoading?: boolean;
}

const COL_COUNT = 6;
const EMPTY_MESSAGE = "No se encontraron clientes.";

function StatusBadge({ isActive }: { isActive: boolean }) {
	return (
		<Badge variant={isActive ? "default" : "destructive"}>
			{isActive ? "Activo" : "Inactivo"}
		</Badge>
	);
}

function CustomerActions({
	customer,
	onEdit,
	onDeactivate,
	onReactivate,
}: CustomerActionsProps & { customer: Customer }) {
	return (
		<div className="flex flex-wrap gap-2">
			{onEdit ? (
				<Button
					variant="default"
					size="sm"
					className="cursor-pointer bg-blue-700 text-white hover:bg-blue-800"
					onClick={() => onEdit(customer)}
				>
					<IconEdit className="h-4 w-4" />
					Editar
				</Button>
			) : null}
			{customer.isActive && onDeactivate ? (
				<Button
					variant="default"
					size="sm"
					className="cursor-pointer bg-red-700 text-white hover:bg-red-800"
					onClick={() => onDeactivate(customer)}
				>
					<IconTrash className="h-4 w-4" />
					Desactivar
				</Button>
			) : null}
			{!customer.isActive && onReactivate ? (
				<Button
					variant="default"
					size="sm"
					className="cursor-pointer bg-green-700 text-white hover:bg-green-800"
					onClick={() => onReactivate(customer)}
				>
					<IconRefresh className="h-4 w-4" />
					Reactivar
				</Button>
			) : null}
		</div>
	);
}

export function CustomersTable({
	customers,
	isLoading,
	...actions
}: CustomersTableProps) {
	const isEmpty = !isLoading && customers.length === 0;

	return (
		<>
			<div className="hidden overflow-x-auto rounded-md border md:block">
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>Nombre / Razón social</TableHead>
							<TableHead>Tipo</TableHead>
							<TableHead>Cédula / RUC</TableHead>
							<TableHead>Teléfono</TableHead>
							<TableHead>Estado</TableHead>
							<TableHead className="w-[220px]">Acciones</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{isLoading
							? Array.from({ length: 5 }).map((_, index) => (
									// biome-ignore lint/suspicious/noArrayIndexKey: skeleton rows
									<TableRow key={index}>
										{Array.from({ length: COL_COUNT }).map((__, cellIndex) => (
											// biome-ignore lint/suspicious/noArrayIndexKey: skeleton cells
											<TableCell key={cellIndex}>
												<Skeleton className="h-4 w-full" />
											</TableCell>
										))}
									</TableRow>
								))
							: null}
						{isEmpty ? (
							<TableRow>
								<TableCell
									colSpan={COL_COUNT}
									className="py-8 text-center text-muted-foreground"
								>
									{EMPTY_MESSAGE}
								</TableCell>
							</TableRow>
						) : null}
						{isLoading
							? null
							: customers.map((customer) => (
									<TableRow key={customer.id}>
										<TableCell>
											<div className="flex flex-col gap-1">
												<span className="font-medium">{customer.name}</span>
												{customer.address ? (
													<span className="text-sm text-muted-foreground">
														{customer.address}
													</span>
												) : null}
											</div>
										</TableCell>
										<TableCell>
											<Badge variant="outline">
												{CUSTOMER_TYPE_LABELS[customer.type]}
											</Badge>
										</TableCell>
										<TableCell className="font-mono text-sm">
											{customer.ruc ?? customer.idCard ?? "—"}
										</TableCell>
										<TableCell>{customer.phone}</TableCell>
										<TableCell>
											<StatusBadge isActive={customer.isActive} />
										</TableCell>
										<TableCell>
											<CustomerActions customer={customer} {...actions} />
										</TableCell>
									</TableRow>
								))}
					</TableBody>
				</Table>
			</div>

			<div className="space-y-3 md:hidden">
				{isLoading
					? Array.from({ length: 3 }).map((_, index) => (
							// biome-ignore lint/suspicious/noArrayIndexKey: skeleton cards
							<Skeleton key={index} className="h-32 w-full rounded-md" />
						))
					: null}
				{isEmpty ? (
					<p className="rounded-md border py-8 text-center text-muted-foreground">
						{EMPTY_MESSAGE}
					</p>
				) : null}
				{isLoading
					? null
					: customers.map((customer) => (
							<div
								key={customer.id}
								className="space-y-3 rounded-md border p-4"
							>
								<div className="flex items-start justify-between gap-2">
									<div className="min-w-0">
										<p className="font-medium break-words">{customer.name}</p>
										<p className="text-sm text-muted-foreground">
											{CUSTOMER_TYPE_LABELS[customer.type]}
										</p>
									</div>
									<StatusBadge isActive={customer.isActive} />
								</div>
								<dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
									<dt className="text-muted-foreground">
										{customer.type === "COMPANY" ? "RUC" : "Cédula"}
									</dt>
									<dd className="font-mono">
										{customer.ruc ?? customer.idCard ?? "—"}
									</dd>
									<dt className="text-muted-foreground">Teléfono</dt>
									<dd>{customer.phone}</dd>
									{customer.address ? (
										<>
											<dt className="text-muted-foreground">Dirección</dt>
											<dd className="break-words">{customer.address}</dd>
										</>
									) : null}
								</dl>
								<CustomerActions customer={customer} {...actions} />
							</div>
						))}
			</div>
		</>
	);
}
