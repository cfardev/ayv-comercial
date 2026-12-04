import { Controller, Get, Query, UseGuards } from "@nestjs/common";
import { RequirePermissions } from "../../auth/decorators/require-permissions.decorator.js";
import { PermissionsGuard } from "../../auth/guards/permissions.guard.js";
import { PERMISSION_KEYS } from "../../auth/permissions/permission-keys.js";
import {
	ProductMovementQueryDto,
	ReportPeriodDto,
	RoiByEntryQueryDto,
} from "./dto/report-query.dto.js";
import type {
	ProductMovementRow,
	ReportResult,
	RoiByEntryRow,
	SalesBySellerRow,
} from "./entities/report.entity.js";
import { ReportsService } from "./reports.service.js";

/** RF-11, ADMIN only. Costs and ROI need no extra stripping: `reports:read` is itself the permission to see them (02-roles-permissions). */
@Controller("reports")
@UseGuards(PermissionsGuard)
export class ReportsController {
	constructor(private readonly reportsService: ReportsService) {}

	@Get("product-movement")
	@RequirePermissions(PERMISSION_KEYS.REPORTS_READ)
	productMovement(
		@Query() query: ProductMovementQueryDto,
	): Promise<ReportResult<ProductMovementRow>> {
		return this.reportsService.productMovement(query);
	}

	@Get("sales-by-seller")
	@RequirePermissions(PERMISSION_KEYS.REPORTS_READ)
	salesBySeller(
		@Query() query: ReportPeriodDto,
	): Promise<ReportResult<SalesBySellerRow>> {
		return this.reportsService.salesBySeller(query);
	}

	@Get("roi-by-entry")
	@RequirePermissions(PERMISSION_KEYS.REPORTS_READ)
	roiByEntry(
		@Query() query: RoiByEntryQueryDto,
	): Promise<ReportResult<RoiByEntryRow>> {
		return this.reportsService.roiByEntry(query);
	}
}
