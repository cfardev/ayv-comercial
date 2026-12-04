import { IsInt, Max, Min } from "class-validator";

/** 0 turns the low-stock alert off (BR-ALR-01). */
export class UpdateThresholdDto {
	@IsInt({ message: "El umbral debe ser un número entero." })
	@Min(0, { message: "El umbral no puede ser negativo." })
	@Max(100_000, { message: "El umbral no puede superar 100 000." })
	lowStockThreshold!: number;
}
