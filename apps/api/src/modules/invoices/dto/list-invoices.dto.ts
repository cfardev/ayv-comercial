import { Type } from "class-transformer";
import {
	IsDateString,
	IsInt,
	IsOptional,
	IsString,
	Max,
	MaxLength,
	Min,
} from "class-validator";

/** BR-FAC-06: search by number, customer or date. */
export class ListInvoicesDto {
	/** `12` or `000012`. */
	@IsOptional()
	@Type(() => Number)
	@IsInt({ message: "El número de factura no es válido." })
	@Min(1, { message: "El número de factura no es válido." })
	number?: number;

	/** Customer name, RUC or cédula as frozen on the invoice. */
	@IsOptional()
	@IsString()
	@MaxLength(200)
	customer?: string;

	@IsOptional()
	@IsDateString({}, { message: "La fecha inicial no es válida." })
	from?: string;

	@IsOptional()
	@IsDateString({}, { message: "La fecha final no es válida." })
	to?: string;

	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(1)
	page?: number;

	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(1)
	@Max(100, { message: "El límite máximo es 100." })
	limit?: number;
}

/** Sales waiting for their invoice; `search` matches the customer or the seller. */
export class ListPendingInvoicesDto {
	@IsOptional()
	@IsString()
	@MaxLength(200)
	search?: string;

	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(1)
	page?: number;

	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(1)
	@Max(100, { message: "El límite máximo es 100." })
	limit?: number;
}
