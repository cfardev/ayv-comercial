import { Type } from "class-transformer";
import {
	ArrayMinSize,
	IsIn,
	IsInt,
	IsNotEmpty,
	IsNumber,
	IsOptional,
	IsString,
	Max,
	MaxLength,
	Min,
	ValidateIf,
	ValidateNested,
} from "class-validator";
import { ProductImageInputDto } from "./product-image-input.dto.js";

export class CreateProductDto {
	@IsString()
	@IsNotEmpty()
	@MaxLength(50)
	barcode!: string;

	@IsString()
	@IsNotEmpty()
	@MaxLength(200)
	name!: string;

	@IsOptional()
	@IsString()
	@MaxLength(2000)
	features?: string;

	@Type(() => Number)
	@IsNumber({}, { message: "El costo debe ser un número." })
	@Min(0, { message: "El costo no puede ser negativo." })
	cost!: number;

	@Type(() => Number)
	@IsNumber({}, { message: "El precio debe ser un número." })
	@Min(0, { message: "El precio no puede ser negativo." })
	price!: number;

	@IsOptional()
	@Type(() => Number)
	@IsInt({ message: "La garantía debe ser un número entero de meses." })
	@Min(0, { message: "La garantía no puede ser negativa." })
	@Max(120, { message: "La garantía no puede superar 120 meses." })
	warrantyMonths?: number;

	@IsIn(["existing", "new"])
	brandMode!: "existing" | "new";

	@ValidateIf((dto: CreateProductDto) => dto.brandMode === "existing")
	@IsString()
	@IsNotEmpty()
	brandId!: string;

	@ValidateIf((dto: CreateProductDto) => dto.brandMode === "new")
	@IsString()
	@IsNotEmpty()
	@MaxLength(120)
	newBrandName?: string;

	@ValidateNested({ each: true })
	@Type(() => ProductImageInputDto)
	@ArrayMinSize(1)
	images!: ProductImageInputDto[];
}
