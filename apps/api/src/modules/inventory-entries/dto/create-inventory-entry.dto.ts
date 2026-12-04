import { Type } from "class-transformer";
import {
	ArrayMinSize,
	IsArray,
	IsDateString,
	IsInt,
	IsNotEmpty,
	IsNumber,
	IsOptional,
	IsString,
	MaxLength,
	Min,
	ValidateNested,
} from "class-validator";

export class CreateInventoryEntryItemDto {
	@IsString()
	@IsNotEmpty({ message: "Selecciona un producto." })
	productId!: string;

	@Type(() => Number)
	@IsInt({ message: "La cantidad debe ser un número entero." })
	@Min(1, { message: "La cantidad debe ser al menos 1." })
	quantity!: number;

	@Type(() => Number)
	@IsNumber(
		{ maxDecimalPlaces: 2 },
		{ message: "El costo unitario debe ser un número con hasta 2 decimales." },
	)
	@Min(0, { message: "El costo unitario no puede ser negativo." })
	unitCost!: number;
}

export class CreateInventoryEntryDto {
	@IsString()
	@IsNotEmpty({ message: "Selecciona un proveedor." })
	supplierId!: string;

	@IsString()
	@IsNotEmpty({ message: "Selecciona una bodega." })
	warehouseId!: string;

	/** ISO date; omitted → now. */
	@IsOptional()
	@IsDateString({}, { message: "La fecha de entrada no es válida." })
	entryDate?: string;

	@IsOptional()
	@IsString()
	@MaxLength(500, {
		message: "Las observaciones admiten hasta 500 caracteres.",
	})
	notes?: string;

	@IsArray()
	@ArrayMinSize(1, { message: "Agrega al menos un producto." })
	@ValidateNested({ each: true })
	@Type(() => CreateInventoryEntryItemDto)
	items!: CreateInventoryEntryItemDto[];
}
