import type { CustomerType } from "../../../../generated/prisma/client.js";

export class CustomerEntity {
	id!: string;
	type!: CustomerType;
	name!: string;
	idCard!: string | null;
	ruc!: string | null;
	phone!: string;
	address!: string | null;
	isActive!: boolean;
	createdAt!: Date;
	updatedAt!: Date;
}
