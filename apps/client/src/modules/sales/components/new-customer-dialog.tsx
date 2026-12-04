import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { CustomerForm } from "@/modules/customers/components/customer-form.js";
import { useCreateCustomer } from "@/modules/customers/hooks/use-customers.js";
import type { Customer } from "@/modules/customers/types/api.js";

interface NewCustomerDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onCreated: (customer: Customer) => void;
}

/** The customers form (T-006) without leaving the sale. */
export function NewCustomerDialog({
	open,
	onOpenChange,
	onCreated,
}: NewCustomerDialogProps) {
	const createCustomer = useCreateCustomer();

	return (
		<Dialog
			open={open}
			onOpenChange={(next) => {
				if (!next) createCustomer.reset();
				onOpenChange(next);
			}}
		>
			<DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
				<DialogHeader>
					<DialogTitle>Nuevo cliente</DialogTitle>
					<DialogDescription>
						Queda seleccionado en la venta al guardarlo.
					</DialogDescription>
				</DialogHeader>
				<CustomerForm
					active={open}
					onSubmit={(data) =>
						createCustomer.mutate(data, {
							onSuccess: (customer) => {
								onCreated(customer);
								onOpenChange(false);
							},
						})
					}
					onCancel={() => onOpenChange(false)}
					errorMessage={createCustomer.error?.message}
					isLoading={createCustomer.isPending}
					idPrefix="sale-new-customer"
				/>
			</DialogContent>
		</Dialog>
	);
}
