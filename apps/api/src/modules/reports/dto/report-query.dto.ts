import { Type } from "class-transformer";
import {
	IsDateString,
	IsIn,
	IsInt,
	IsOptional,
	IsString,
	Max,
	Min,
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

export class ProductMovementQueryDto extends ReportPeriodDto {
	@IsOptional()
	@IsIn([...MOVEMENT_ORDERS], { message: "El orden debe ser top o bottom." })
	order?: MovementOrder;

	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(1)
	@Max(100, { message: "El límite máximo es 100." })
	limit?: number;
}

export class RoiByEntryQueryDto extends ReportPeriodDto {
	/** Only this product's lines of each entry. */
	@IsOptional()
	@IsString()
	productId?: string;
}
