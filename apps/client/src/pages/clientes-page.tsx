import { IconPlus, IconSearch } from "@tabler/icons-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { DataTablePagination } from "@/components/data-table-pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { useDebounce } from "@/hooks/use-debounce.js";
import { usePaginationState } from "@/hooks/use-pagination-state";
import { useAuth } from "@/lib/auth-context.js";
import { PERMISSION_KEYS } from "@/lib/permission-keys.js";
import { CustomersTable } from "@/modules/customers/components/customers-table.js";
import {
	useCustomers,
	useDeactivateCustomer,
	useReactivateCustomer,
} from "@/modules/customers/hooks/use-customers.js";
import {
	CUSTOMER_TYPE_LABELS,
	type Customer,
	type CustomerType,
} from "@/modules/customers/types/api.js";
import { ConfirmDialog } from "@/modules/users/components/confirm-dialog.js";

type StatusFilter = "ALL" | "true" | "false";
type TypeFilter = "ALL" | CustomerType;

const statusOptions: { value: StatusFilter; label: string }[] = [
	{ value: "true", label: "Activos" },
	{ value: "false", label: "Inactivos" },
	{ value: "ALL", label: "Todos" },
];

const typeOptions: { value: TypeFilter; label: string }[] = [
	{ value: "ALL", label: "Todos los tipos" },
	{ value: "INDIVIDUAL", label: CUSTOMER_TYPE_LABELS.INDIVIDUAL },
	{ value: "COMPANY", label: CUSTOMER_TYPE_LABELS.COMPANY },
];

const DEBOUNCE_DELAY = 300;

export function ClientesPage() {
	const navigate = useNavigate();
	const { can } = useAuth();
	const [search, setSearch] = useState("");
	const debouncedSearch = useDebounce(search, DEBOUNCE_DELAY);
	const [status, setStatus] = useState<StatusFilter>("true");
	const [type, setType] = useState<TypeFilter>("ALL");
	const { page, setPage, pageSize, setPageSize, resetPage } =
		usePaginationState();
	const [confirmDialog, setConfirmDialog] = useState<{
		open: boolean;
		customer: Customer | null;
		action: "deactivate" | "reactivate" | null;
	}>({ open: false, customer: null, action: null });

	const { data: customersData, isLoading: customersLoading } = useCustomers({
		search: debouncedSearch || undefined,
		type: type !== "ALL" ? type : undefined,
		status,
		page,
		limit: pageSize,
	});

	const deactivateCustomer = useDeactivateCustomer();
	const reactivateCustomer = useReactivateCustomer();

	const customers = customersData?.data ?? [];
	const total = customersData?.total ?? 0;
	const totalPages = customersData?.totalPages ?? 1;

	function handleEdit(customer: Customer) {
		navigate(`/clientes/${customer.id}/editar`, { state: { customer } });
	}

	function handleDeactivate(customer: Customer) {
		setConfirmDialog({ open: true, customer, action: "deactivate" });
	}

	function handleReactivate(customer: Customer) {
		setConfirmDialog({ open: true, customer, action: "reactivate" });
	}

	function handleConfirm() {
		const { customer, action } = confirmDialog;
		if (!customer || !action) return;

		if (action === "deactivate") {
			deactivateCustomer.mutate(customer.id, {
				onSuccess: () =>
					setConfirmDialog({ open: false, customer: null, action: null }),
			});
			return;
		}

		reactivateCustomer.mutate(customer.id, {
			onSuccess: () =>
				setConfirmDialog({ open: false, customer: null, action: null }),
		});
	}

	const isConfirmLoading =
		deactivateCustomer.isPending || reactivateCustomer.isPending;

	const confirmProps =
		confirmDialog.action === "deactivate"
			? {
					title: "Desactivar cliente",
					description: `¿Desactivar "${confirmDialog.customer?.name}"? Dejará de estar disponible para nuevas ventas.`,
					confirmLabel: "Desactivar",
					variant: "destructive" as const,
				}
			: {
					title: "Reactivar cliente",
					description: `¿Reactivar "${confirmDialog.customer?.name}"? Volverá a estar disponible para nuevas ventas.`,
					confirmLabel: "Reactivar",
					variant: "default" as const,
				};

	return (
		<div className="space-y-4">
			<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
				<div>
					<h1 className="text-2xl font-semibold tracking-tight">Clientes</h1>
					<p className="text-sm text-muted-foreground">
						Gestiona el maestro de clientes para ventas y facturación.
					</p>
				</div>
				{can(PERMISSION_KEYS.CUSTOMERS_CREATE) ? (
					<Button asChild className="cursor-pointer">
						<Link to="/clientes/nuevo">
							<IconPlus className="mr-2 h-4 w-4" />
							Nuevo cliente
						</Link>
					</Button>
				) : null}
			</div>

			<div className="flex flex-wrap gap-3">
				<div className="relative w-full sm:min-w-[200px] sm:flex-1">
					<IconSearch className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
					<Input
						placeholder="Nombre, cédula, RUC o teléfono"
						aria-label="Buscar clientes"
						value={search}
						onChange={(event) => {
							setSearch(event.target.value);
							resetPage();
						}}
						className="pl-9"
					/>
				</div>
				<Select
					value={type}
					onValueChange={(value) => {
						setType(value as TypeFilter);
						resetPage();
					}}
				>
					<SelectTrigger
						className="w-[calc(50%-0.375rem)] cursor-pointer sm:w-[180px]"
						aria-label="Tipo de cliente"
					>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						{typeOptions.map((option) => (
							<SelectItem
								key={option.value}
								value={option.value}
								className="cursor-pointer"
							>
								{option.label}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				<Select
					value={status}
					onValueChange={(value) => {
						setStatus(value as StatusFilter);
						resetPage();
					}}
				>
					<SelectTrigger
						className="w-[calc(50%-0.375rem)] cursor-pointer sm:w-[140px]"
						aria-label="Estado"
					>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						{statusOptions.map((option) => (
							<SelectItem
								key={option.value}
								value={option.value}
								className="cursor-pointer"
							>
								{option.label}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			</div>

			<CustomersTable
				customers={customers}
				onEdit={can(PERMISSION_KEYS.CUSTOMERS_UPDATE) ? handleEdit : undefined}
				onDeactivate={
					can(PERMISSION_KEYS.CUSTOMERS_DEACTIVATE)
						? handleDeactivate
						: undefined
				}
				onReactivate={
					can(PERMISSION_KEYS.CUSTOMERS_REACTIVATE)
						? handleReactivate
						: undefined
				}
				isLoading={customersLoading}
			/>

			<DataTablePagination
				page={page}
				totalPages={totalPages}
				total={total}
				pageSize={pageSize}
				onPageChange={setPage}
				onPageSizeChange={setPageSize}
				itemLabel="cliente"
			/>

			<ConfirmDialog
				open={confirmDialog.open}
				onOpenChange={(open) => {
					if (!open) {
						setConfirmDialog({ open: false, customer: null, action: null });
					}
				}}
				title={confirmProps.title}
				description={confirmProps.description}
				confirmLabel={confirmProps.confirmLabel}
				onConfirm={handleConfirm}
				isLoading={isConfirmLoading}
				variant={confirmProps.variant}
			/>
		</div>
	);
}
