export class SupplierEntity {
	id!: string;
	name!: string;
	ruc!: string;
	contactName!: string | null;
	phone!: string | null;
	email!: string | null;
	address!: string | null;
	status!: boolean;
	createdAt!: Date;
	updatedAt!: Date;
}
