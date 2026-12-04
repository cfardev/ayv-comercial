import { Type } from "class-transformer";
import {
	ArrayMinSize,
	IsArray,
	IsInt,
	IsNotEmpty,
	IsNumber,
	IsOptional,
	IsString,
	MaxLength,
	Min,
	ValidateNested,
} from "class-validator";

export class CreateSaleItemDto {
	@IsString()
	@IsNotEmpty({ message: "Selecciona un producto." })
	productId!: string;

	@IsString()
	@IsNotEmpty({ message: "Selecciona una bodega." })
	warehouseId!: string;

	@Type(() => Number)
	@IsInt({ message: "La cantidad debe ser un número entero." })
	@Min(1, { message: "La cantidad debe ser al menos 1." })
	quantity!: number;

	/** Discount per unit (BR-SAL-02); omitted → 0. */
	@IsOptional()
	@Type(() => Number)
	@IsNumber(
		{ maxDecimalPlaces: 2 },
		{ message: "El descuento debe ser un número con hasta 2 decimales." },
	)
	@Min(0, { message: "El descuento no puede ser negativo." })
	unitDiscount?: number;
}

/** Body of `POST /sales` and of `PUT /sales/:id`, which replaces the whole sale. */
export class CreateSaleDto {
	@IsString()
	@IsNotEmpty({ message: "Selecciona un cliente." })
	customerId!: string;

	@IsOptional()
	@IsString()
	@MaxLength(500, {
		message: "La dirección de envío admite hasta 500 caracteres.",
	})
	shippingAddress?: string;

	@IsArray()
	@ArrayMinSize(1, { message: "Agrega al menos un producto." })
	@ValidateNested({ each: true })
	@Type(() => CreateSaleItemDto)
	items!: CreateSaleItemDto[];
}
