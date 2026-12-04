import type {
	UserRole,
	UserStatus,
} from "../../../../generated/prisma/client.js";

/** Never carries the password hash. */
export class UserEntity {
	id!: string;
	fullName!: string;
	username!: string;
	email!: string | null;
	status!: UserStatus;
	role!: {
		slug: UserRole;
		name: string;
	};
	createdAt!: Date;
	updatedAt!: Date;
}
