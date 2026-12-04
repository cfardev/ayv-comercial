import { IsIn, IsNumberString, IsOptional, IsString } from "class-validator";
import {
	STOCK_STATUS_FILTERS,
	type StockStatusFilter,
} from "../interfaces/stock-filters.interface.js";

export class ListStockDto {
	/** Matches product name, brand name or barcode. */
	@IsOptional()
	@IsString()
	search?: string;

	@IsOptional()
	@IsIn([...STOCK_STATUS_FILTERS], {
		message: "El estado debe ser available, low u out.",
	})
	stockStatus?: StockStatusFilter;

	@IsOptional()
	@IsString()
	warehouseId?: string;

	@IsOptional()
	@IsNumberString()
	page?: string;

	@IsOptional()
	@IsNumberString()
	limit?: string;
}
