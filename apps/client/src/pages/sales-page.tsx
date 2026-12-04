import { IconPlus } from "@tabler/icons-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { DataTablePagination } from "@/components/data-table-pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { usePaginationState } from "@/hooks/use-pagination-state";
import { useAuth } from "@/lib/auth-context";
import { PERMISSION_KEYS } from "@/lib/permission-keys";
import { formatMoney } from "@/modules/products/utils/format-money.js";
import { CustomerPicker } from "@/modules/sales/components/customer-picker.js";
import { SaleStatusBadge } from "@/modules/sales/components/sale-status-badge.js";
import { useSales } from "@/modules/sales/hooks/use-sales.js";
import {
	SALE_STATUS_LABELS,
	type SaleStatus,
} from "@/modules/sales/types/api.js";
import { formatSaleDate } from "@/modules/sales/utils/format-sale-date.js";
import { useUsers } from "@/modules/users/hooks/use-users.js";

const ALL = "ALL";
const NO_FILTERS = {
	customerId: "",
	sellerId: ALL,
	status: ALL,
	from: "",
	to: "",
};

const selectTriggerClass =
	"w-full cursor-pointer data-[size=default]:h-11 md:data-[size=default]:h-9";

/** ADMIN only (`users:read`): mounted just for users who see every sale. */
function SellerFilter({
	value,
	onChange,
}: {
	value: string;
	onChange: (sellerId: string) => void;
}) {
	const { data } = useUsers({ status: "ALL", limit: 100 });
	const sellers = (data?.data ?? []).filter(
		(u) => u.role.slug === "SELLER" || u.role.slug === "ADMIN",
	);
	return (
		<Select value={value} onValueChange={onChange}>
			<SelectTrigger aria-label="Vendedor" className={selectTriggerClass}>
				<SelectValue />
			</SelectTrigger>
			<SelectContent>
				<SelectItem value={ALL} className="cursor-pointer">
					Todos los vendedores
				</SelectItem>
				{sellers.map((u) => (
					<SelectItem key={u.id} value={u.id} className="cursor-pointer">
						{u.fullName}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}

export function SalesPage() {
	const navigate = useNavigate();
	const { can } = useAuth();
	const canSeeAll = can(PERMISSION_KEYS.SALES_READ_ALL);
	const [filters, setFilters] = useState(NO_FILTERS);
	const [customerName, setCustomerName] = useState("");
	const { page, setPage, pageSize, setPageSize, resetPage } =
		usePaginationState();

	const { data, isLoading } = useSales({
		customerId: filters.customerId,
		from: filters.from,
		to: filters.to,
		sellerId: filters.sellerId === ALL ? undefined : filters.sellerId,
		status: filters.status === ALL ? undefined : (filters.status as SaleStatus),
		page,
		limit: pageSize,
	});
	const sales = data?.data ?? [];

	function updateFilters(patch: Partial<typeof NO_FILTERS>) {
		setFilters((current) => ({ ...current, ...patch }));
		resetPage();
	}

	const hasFilters = JSON.stringify(filters) !== JSON.stringify(NO_FILTERS);
	const openSale = (id: string) => navigate(`/ventas/${id}`);

	return (
		<div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
			<div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
				<div>
					<h1 className="text-2xl font-semibold tracking-tight">Ventas</h1>
					<p className="text-muted-foreground text-sm">
						{canSeeAll ? "Ventas de todos los vendedores." : "Tus ventas."}
					</p>
				</div>
				{can(PERMISSION_KEYS.SALES_CREATE) && (
					<Button
						type="button"
						className="h-11 cursor-pointer gap-2 md:h-9"
						onClick={() => navigate("/ventas/nueva")}
					>
						<IconPlus className="size-4" />
						Nueva venta
					</Button>
				)}
			</div>

			<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
				<div className="min-w-0 lg:col-span-2">
					<CustomerPicker
						value={filters.customerId}
						onSelect={(customer) => {
							setCustomerName(customer.name);
							updateFilters({ customerId: customer.id });
						}}
						fallbackLabel={customerName}
						placeholder="Todos los clientes"
					/>
				</div>
				{canSeeAll && (
					<div className="lg:col-span-2">
						<SellerFilter
							value={filters.sellerId}
							onChange={(sellerId) => updateFilters({ sellerId })}
						/>
					</div>
				)}
				<div className="lg:col-span-2">
					<Select
						value={filters.status}
						onValueChange={(status) => updateFilters({ status })}
					>
						<SelectTrigger aria-label="Estado" className={selectTriggerClass}>
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value={ALL} className="cursor-pointer">
								Todos los estados
							</SelectItem>
							{Object.entries(SALE_STATUS_LABELS).map(([value, label]) => (
								<SelectItem
									key={value}
									value={value}
									className="cursor-pointer"
								>
									{label}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</div>
				<div className="flex items-center gap-2 lg:col-span-2">
					<Label
						htmlFor="sales-from"
						className="text-muted-foreground w-12 shrink-0 font-normal"
					>
						Desde
					</Label>
					<Input
						id="sales-from"
						type="date"
						className="h-11 md:h-9"
						value={filters.from}
						onChange={(e) => updateFilters({ from: e.target.value })}
					/>
				</div>
				<div className="flex items-center gap-2 lg:col-span-2">
					<Label
						htmlFor="sales-to"
						className="text-muted-foreground w-12 shrink-0 font-normal"
					>
						Hasta
					</Label>
					<Input
						id="sales-to"
						type="date"
						className="h-11 md:h-9"
						value={filters.to}
						onChange={(e) => updateFilters({ to: e.target.value })}
					/>
				</div>
				{hasFilters && (
					<Button
						type="button"
						variant="ghost"
						className="h-11 cursor-pointer md:h-9"
						onClick={() => {
							setCustomerName("");
							updateFilters(NO_FILTERS);
						}}
					>
						Limpiar filtros
					</Button>
				)}
			</div>

			{isLoading ? (
				<div className="flex flex-col gap-2">
					{["sk-1", "sk-2", "sk-3"].map((key) => (
						<Skeleton key={key} className="h-16 w-full" />
					))}
				</div>
			) : sales.length === 0 ? (
				<p className="text-muted-foreground rounded-lg border py-10 text-center text-sm">
					No hay ventas para mostrar.
				</p>
			) : (
				<>
					<ul className="flex flex-col gap-3 md:hidden">
						{sales.map((sale) => (
							<li key={sale.id}>
								<button
									type="button"
									className="flex w-full cursor-pointer flex-col gap-1.5 rounded-lg border p-4 text-left"
									onClick={() => openSale(sale.id)}
								>
									<span className="flex items-start justify-between gap-3">
										<span className="min-w-0 font-semibold leading-tight break-words">
											{sale.customerName}
										</span>
										<span className="shrink-0 font-medium tabular-nums">
											{formatMoney(sale.total)}
										</span>
									</span>
									<span className="text-muted-foreground text-xs">
										{formatSaleDate(sale.createdAt)}
										{canSeeAll && ` · ${sale.sellerName}`}
									</span>
									<SaleStatusBadge status={sale.status} />
								</button>
							</li>
						))}
					</ul>

					<div className="hidden rounded-md border md:block">
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Fecha</TableHead>
									<TableHead>Cliente</TableHead>
									{canSeeAll && <TableHead>Vendedor</TableHead>}
									<TableHead>Estado</TableHead>
									<TableHead className="text-right">Total</TableHead>
									<TableHead className="w-0" />
								</TableRow>
							</TableHeader>
							<TableBody>
								{sales.map((sale) => (
									<TableRow key={sale.id}>
										<TableCell>{formatSaleDate(sale.createdAt)}</TableCell>
										<TableCell className="font-medium">
											{sale.customerName}
										</TableCell>
										{canSeeAll && <TableCell>{sale.sellerName}</TableCell>}
										<TableCell>
											<SaleStatusBadge status={sale.status} />
										</TableCell>
										<TableCell className="text-right tabular-nums">
											{formatMoney(sale.total)}
										</TableCell>
										<TableCell>
											<Button
												type="button"
												variant="outline"
												size="sm"
												className="cursor-pointer"
												onClick={() => openSale(sale.id)}
											>
												Detalle
											</Button>
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					</div>
				</>
			)}

			<DataTablePagination
				page={page}
				totalPages={data?.totalPages ?? 1}
				total={data?.total ?? 0}
				pageSize={pageSize}
				onPageChange={setPage}
				onPageSizeChange={setPageSize}
				itemLabel="venta"
			/>
		</div>
	);
}
