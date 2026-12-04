import { Type } from "class-transformer";
import {
	IsIn,
	IsInt,
	IsNotEmpty,
	IsOptional,
	IsString,
	Max,
	MaxLength,
	Min,
	ValidateIf,
	ValidateNested,
} from "class-validator";
import { ProductImageInputDto } from "./product-image-input.dto.js";

/** Cost and price are not editable here: they change through `PATCH /products/:id/pricing`. */
export class UpdateProductDto {
	@IsOptional()
	@IsString()
	@MaxLength(50)
	barcode?: string;

	@IsOptional()
	@IsString()
	@MaxLength(200)
	name?: string;

	@IsOptional()
	@IsString()
	@MaxLength(2000)
	features?: string;

	@IsOptional()
	@Type(() => Number)
	@IsInt({ message: "La garantía debe ser un número entero de meses." })
	@Min(0, { message: "La garantía no puede ser negativa." })
	@Max(120, { message: "La garantía no puede superar 120 meses." })
	warrantyMonths?: number;

	@IsOptional()
	@ValidateNested({ each: true })
	@Type(() => ProductImageInputDto)
	images?: ProductImageInputDto[];

	@IsOptional()
	@IsIn(["existing", "new"])
	brandMode?: "existing" | "new";

	@ValidateIf((dto: UpdateProductDto) => dto.brandMode === "existing")
	@IsString()
	@IsNotEmpty()
	brandId?: string;

	@ValidateIf((dto: UpdateProductDto) => dto.brandMode === "new")
	@IsString()
	@IsNotEmpty()
	@MaxLength(120)
	newBrandName?: string;
}
