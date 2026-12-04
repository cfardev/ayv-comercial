import { IconPlus, IconSearch } from "@tabler/icons-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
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
import { useBrandsList } from "@/modules/brands/hooks/use-brands.js";
import { ProductsTable } from "@/modules/products/components/products-table.js";
import { UpdatePricingDialog } from "@/modules/products/components/update-pricing-dialog.js";
import {
	useDeactivateProduct,
	useProductDeactivationInfo,
	useProducts,
	useReactivateProduct,
	useUpdatePricing,
} from "@/modules/products/hooks/use-products.js";
import type {
	Product,
	ProductDeactivationInfo,
	UpdatePricingPayload,
} from "@/modules/products/types/api.js";
import { ConfirmDialog } from "@/modules/users/components/confirm-dialog.js";

type StatusFilter = "ALL" | "true" | "false";

const statusOptions: { value: StatusFilter; label: string }[] = [
	{ value: "true", label: "Activos" },
	{ value: "ALL", label: "Todos" },
	{ value: "false", label: "Inactivos" },
];

const DEBOUNCE_DELAY = 300;

export function ProductosPage() {
	const navigate = useNavigate();
	const { can } = useAuth();
	const canCreate = can(PERMISSION_KEYS.PRODUCTS_CREATE);
	const canEdit = can(PERMISSION_KEYS.PRODUCTS_UPDATE);
	const canDeactivate = can(PERMISSION_KEYS.PRODUCTS_DEACTIVATE);
	const canReactivate = can(PERMISSION_KEYS.PRODUCTS_REACTIVATE);
	const canViewCost = can(PERMISSION_KEYS.PRODUCTS_VIEW_COST);
	const canUpdatePricing = can(PERMISSION_KEYS.PRODUCTS_PRICING);

	const [search, setSearch] = useState("");
	const debouncedSearch = useDebounce(search, DEBOUNCE_DELAY);
	const [status, setStatus] = useState<StatusFilter>("true");
	const [brandId, setBrandId] = useState<string | "ALL">("ALL");
	const { page, setPage, pageSize, setPageSize, resetPage } =
		usePaginationState();

	const [confirmDialog, setConfirmDialog] = useState<{
		open: boolean;
		product: Product | null;
		action: "deactivate" | "reactivate" | null;
		info: ProductDeactivationInfo | null;
	}>({ open: false, product: null, action: null, info: null });

	const [pricingDialogOpen, setPricingDialogOpen] = useState(false);
	const [pricingProduct, setPricingProduct] = useState<Product | null>(null);
	const [pricingError, setPricingError] = useState<string | null>(null);

	const [pendingDeactivateId, setPendingDeactivateId] = useState<string | null>(
		null,
	);
	const { data: deactivationInfo, error: deactivationInfoError } =
		useProductDeactivationInfo(pendingDeactivateId);

	const { data: brandsData } = useBrandsList({
		status: "true",
		limit: 100,
		page: 1,
	});
	const brandOptions = useMemo(
		() => brandsData?.data ?? [],
		[brandsData?.data],
	);

	const { data: productsData, isLoading: productsLoading } = useProducts({
		search: debouncedSearch || undefined,
		status,
		brandId: brandId === "ALL" ? undefined : brandId,
		page,
		limit: pageSize,
	});

	const deactivateProduct = useDeactivateProduct();
	const reactivateProduct = useReactivateProduct();
	const updatePricing = useUpdatePricing();

	const products = productsData?.data ?? [];
	const total = productsData?.total ?? 0;
	const totalPages = productsData?.totalPages ?? 1;

	// Open confirm dialog once deactivation info is fetched
	useEffect(() => {
		if (!deactivationInfo || !pendingDeactivateId) return;
		const product = products.find((p) => p.id === pendingDeactivateId);
		if (!product) return;

		setConfirmDialog({
			open: true,
			product,
			action: "deactivate",
			info: deactivationInfo,
		});
		setPendingDeactivateId(null);
	}, [deactivationInfo, pendingDeactivateId, products]);

	useEffect(() => {
		if (!deactivationInfoError) return;
		toast.error(deactivationInfoError.message);
		setPendingDeactivateId(null);
	}, [deactivationInfoError]);

	function handleEdit(product: Product) {
		navigate(`/productos/${product.id}/editar`);
	}

	function handleOpenPricingDialog(product: Product) {
		setPricingError(null);
		setPricingProduct(product);
		setPricingDialogOpen(true);
	}

	async function handleSubmitPricing(payload: UpdatePricingPayload) {
		if (!pricingProduct) return;
		setPricingError(null);
		try {
			await updatePricing.mutateAsync({ id: pricingProduct.id, data: payload });
			setPricingDialogOpen(false);
			setPricingProduct(null);
		} catch (e) {
			setPricingError(
				e instanceof Error ? e.message : "Error al guardar precios",
			);
		}
	}

	function handleDeactivate(product: Product) {
		setPendingDeactivateId(product.id);
	}

	function handleReactivate(product: Product) {
		setConfirmDialog({
			open: true,
			product,
			action: "reactivate",
			info: null,
		});
	}

	async function handleConfirm() {
		const { product, action } = confirmDialog;
		if (!product || !action) return;

		const mutation =
			action === "deactivate" ? deactivateProduct : reactivateProduct;
		mutation.mutate(product.id, {
			onSuccess: () =>
				setConfirmDialog({
					open: false,
					product: null,
					action: null,
					info: null,
				}),
			onError: (e) => toast.error(e.message),
		});
	}

	function buildConfirmProps() {
		const { product, action, info } = confirmDialog;
		if (!product || !action)
			return {
				title: "",
				description: "",
				confirmLabel: "",
				variant: "default" as const,
			};

		if (action === "deactivate") {
			const stockTotal = info?.stockTotal ?? 0;
			const pendingSales = info?.pendingSalesCount ?? 0;
			const stockWarning =
				stockTotal > 0
					? ` Todavía tiene ${stockTotal} unidad${stockTotal === 1 ? "" : "es"} en existencia.`
					: "";
			const salesWarning =
				pendingSales > 0
					? ` Aparece en ${pendingSales} venta${pendingSales === 1 ? "" : "s"} pendiente${pendingSales === 1 ? "" : "s"}.`
					: "";
			return {
				title: "Desactivar producto",
				description: `¿Desactivar "${product.name}"? No aparecerá en ventas nuevas.${stockWarning}${salesWarning}`,
				confirmLabel: "Desactivar",
				variant: "destructive" as const,
			};
		}

		return {
			title: "Reactivar producto",
			description: `¿Reactivar "${product.name}"?`,
			confirmLabel: "Reactivar",
			variant: "default" as const,
		};
	}

	const confirmProps = buildConfirmProps();
	const isConfirmLoading =
		deactivateProduct.isPending || reactivateProduct.isPending;

	return (
		<div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
			<div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
				<div>
					<h1 className="text-2xl font-semibold tracking-tight">Productos</h1>
					<p className="text-muted-foreground text-sm">
						Catálogo con existencias por bodega ({total} en esta vista).
					</p>
				</div>
				{canCreate ? (
					<Button
						type="button"
						className="cursor-pointer gap-2 self-start md:self-auto"
						onClick={() => navigate("/productos/nuevo")}
					>
						<IconPlus className="size-4" />
						Nuevo producto
					</Button>
				) : null}
			</div>

			<div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
				<div className="relative flex-1 min-w-[200px]">
					<IconSearch className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
					<Input
						placeholder="Buscar por nombre, marca o código de barras…"
						className="pl-9"
						value={search}
						onChange={(e) => {
							setSearch(e.target.value);
							resetPage();
						}}
					/>
				</div>
				<Select
					value={brandId}
					onValueChange={(v) => {
						setBrandId(v as string | "ALL");
						resetPage();
					}}
				>
					<SelectTrigger className="w-full cursor-pointer md:w-[180px]">
						<SelectValue placeholder="Marca" />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value="ALL" className="cursor-pointer">
							Todas las marcas
						</SelectItem>
						{brandOptions.map((b) => (
							<SelectItem key={b.id} value={b.id} className="cursor-pointer">
								{b.name}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				<Select
					value={status}
					onValueChange={(v) => {
						setStatus(v as StatusFilter);
						resetPage();
					}}
				>
					<SelectTrigger className="w-full cursor-pointer md:w-[160px]">
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						{statusOptions.map((o) => (
							<SelectItem
								key={o.value}
								value={o.value}
								className="cursor-pointer"
							>
								{o.label}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			</div>

			<ProductsTable
				products={products}
				onEdit={handleEdit}
				onDeactivate={handleDeactivate}
				onReactivate={handleReactivate}
				onUpdatePricing={handleOpenPricingDialog}
				canEdit={canEdit}
				canDeactivate={canDeactivate}
				canReactivate={canReactivate}
				canUpdatePricing={canUpdatePricing}
				canViewCost={canViewCost}
				isLoading={productsLoading}
			/>

			<DataTablePagination
				page={page}
				totalPages={totalPages}
				total={total}
				pageSize={pageSize}
				onPageChange={setPage}
				onPageSizeChange={setPageSize}
				itemLabel="producto"
			/>

			<ConfirmDialog
				open={confirmDialog.open}
				onOpenChange={(open) => {
					if (!open) {
						setConfirmDialog({
							open: false,
							product: null,
							action: null,
							info: null,
						});
						setPendingDeactivateId(null);
					}
				}}
				title={confirmProps.title}
				description={confirmProps.description}
				confirmLabel={confirmProps.confirmLabel}
				onConfirm={handleConfirm}
				isLoading={isConfirmLoading}
				variant={confirmProps.variant}
			/>

			<UpdatePricingDialog
				open={pricingDialogOpen}
				onOpenChange={(open) => {
					setPricingDialogOpen(open);
					if (!open) {
						setPricingProduct(null);
						setPricingError(null);
					}
				}}
				product={pricingProduct}
				onSubmit={handleSubmitPricing}
				isLoading={updatePricing.isPending}
				errorMessage={pricingError}
			/>
		</div>
	);
}
