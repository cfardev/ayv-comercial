import { Transform } from "class-transformer";
import {
	IsDateString,
	IsIn,
	IsInt,
	IsOptional,
	IsString,
	Max,
	Min,
	ValidateIf,
} from "class-validator";

/** Every report needs a period: whole days in Nicaragua time (D-16), both inclusive. */
export class ReportPeriodDto {
	@IsDateString(
		{},
		{ message: "La fecha inicial es obligatoria y debe ser válida." },
	)
	from!: string;

	@IsDateString(
		{},
		{ message: "La fecha final es obligatoria y debe ser válida." },
	)
	to!: string;
}

export const MOVEMENT_ORDERS = ["top", "bottom"] as const;
export type MovementOrder = (typeof MOVEMENT_ORDERS)[number];

const MAX_MOVEMENT_LIMIT = 2000;

export class ProductMovementQueryDto extends ReportPeriodDto {
	@IsOptional()
	@IsIn([...MOVEMENT_ORDERS], { message: "El orden debe ser top o bottom." })
	order?: MovementOrder;

	/** `all` returns every row: "bottom" lists every active product, however large the catalog. */
	@IsOptional()
	@Transform(({ value }) => (value === "all" ? value : Number(value)))
	@ValidateIf((query) => query.limit !== "all")
	@IsInt({ message: "El límite debe ser un número entero o all." })
	@Min(1, { message: "El límite mínimo es 1." })
	@Max(MAX_MOVEMENT_LIMIT, {
		message: `El límite máximo es ${MAX_MOVEMENT_LIMIT}, o all.`,
	})
	limit?: number | "all";
}

export class RoiByEntryQueryDto extends ReportPeriodDto {
	/** Only this product's lines of each entry. */
	@IsOptional()
	@IsString()
	productId?: string;
}
