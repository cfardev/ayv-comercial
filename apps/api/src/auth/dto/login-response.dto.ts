export class LoginResponseUserDto {
	id!: string;
	fullName!: string;
	email!: string | null; // TODO(T-004): replace with username
	role!: {
		name: string;
		slug: string;
	};
	permissions!: string[];
}

export class LoginResponseDto {
	accessToken!: string;
	expiresIn!: number;
	user!: LoginResponseUserDto;
}
