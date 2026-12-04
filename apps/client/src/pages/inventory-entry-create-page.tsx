import { IconArrowLeft } from "@tabler/icons-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { PERMISSION_KEYS } from "@/lib/permission-keys";
import { EntryForm } from "@/modules/inventory-entries/components/entry-form.js";
import { useCreateInventoryEntry } from "@/modules/inventory-entries/hooks/use-inventory-entries.js";
import type { EntryFormValues } from "@/modules/inventory-entries/types/schema.js";
import { buildEntryPayload } from "@/modules/inventory-entries/utils/entry-payload.js";

export function InventoryEntryCreatePage() {
	const navigate = useNavigate();
	const { can } = useAuth();
	const createEntry = useCreateInventoryEntry();

	function goBack() {
		navigate("/inventario/entradas");
	}

	function onSubmit(values: EntryFormValues) {
		createEntry.mutate(buildEntryPayload(values), {
			onSuccess: () => {
				toast.success("Entrada registrada");
				goBack();
			},
		});
	}

	if (!can(PERMISSION_KEYS.INVENTORY_ENTRIES_CREATE)) {
		return (
			<p className="text-muted-foreground p-4 text-sm">
				No tienes permiso para registrar entradas.
			</p>
		);
	}

	return (
		<div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
			<div className="flex flex-col gap-3">
				<Button
					type="button"
					variant="ghost"
					className="-ml-2 w-fit cursor-pointer gap-2 text-muted-foreground"
					onClick={goBack}
				>
					<IconArrowLeft className="size-4" />
					Volver al listado
				</Button>
				<div>
					<h1 className="text-2xl font-semibold tracking-tight">
						Nueva entrada
					</h1>
					<p className="text-muted-foreground text-sm">
						Registra la mercancía recibida de un proveedor en una bodega.
					</p>
				</div>
			</div>

			<EntryForm
				onSubmit={onSubmit}
				onCancel={goBack}
				isLoading={createEntry.isPending}
				errorMessage={createEntry.error?.message}
				showTotal={can(PERMISSION_KEYS.INVENTORY_ENTRIES_COST_HISTORY)}
			/>
		</div>
	);
}
