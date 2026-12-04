import { IsOptional, IsString, MaxLength } from "class-validator";

export class SearchCustomersDto {
	@IsOptional()
	@IsString()
	@MaxLength(200)
	q?: string;
}
