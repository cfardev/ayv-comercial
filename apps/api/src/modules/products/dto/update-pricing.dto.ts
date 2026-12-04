import {
	IsBoolean,
	IsNumber,
	IsOptional,
	IsString,
	MaxLength,
	Min,
} from "class-validator";

/** Price and/or cost; an omitted field keeps its current value. */
export class UpdatePricingDto {
	@IsOptional()
	@IsNumber({}, { message: "El costo debe ser un número." })
	@Min(0, { message: "El costo no puede ser negativo." })
	cost?: number;

	@IsOptional()
	@IsNumber({}, { message: "El precio debe ser un número." })
	@Min(0, { message: "El precio no puede ser negativo." })
	salePrice?: number;

	@IsOptional()
	@IsString()
	@MaxLength(500)
	justification?: string;

	/**
	 * Required when salePrice < cost (negative margin warning override).
	 */
	@IsOptional()
	@IsBoolean()
	forceNegativeMargin?: boolean;

	/**
	 * Required when price variation > 50% from previous price (large variation warning override).
	 */
	@IsOptional()
	@IsBoolean()
	forceLargeVariation?: boolean;
}
