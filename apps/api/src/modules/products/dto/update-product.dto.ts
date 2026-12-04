import { Type } from "class-transformer";
import {
	IsIn,
	IsInt,
	IsNotEmpty,
	IsNumber,
	IsOptional,
	IsString,
	MaxLength,
	Min,
	ValidateIf,
	ValidateNested,
} from "class-validator";
import { ProductImageInputDto } from "./product-image-input.dto.js";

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
	@IsNumber()
	@Min(0.01)
	cost?: number;

	@IsOptional()
	@Type(() => Number)
	@IsNumber()
	@Min(0.01)
	price?: number;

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

	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(0)
	lowStockThreshold?: number;
}
