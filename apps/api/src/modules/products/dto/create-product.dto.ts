import { Type } from "class-transformer";
import {
	ArrayMinSize,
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
	@IsNumber()
	@Min(0.01)
	cost!: number;

	@Type(() => Number)
	@IsNumber()
	@Min(0.01)
	price!: number;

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

	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(0)
	lowStockThreshold?: number;
}
