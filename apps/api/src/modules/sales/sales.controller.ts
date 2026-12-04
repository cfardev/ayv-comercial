import {
	Body,
	Controller,
	Get,
	Param,
	Post,
	Put,
	Query,
	Req,
	UseGuards,
} from "@nestjs/common";
import type { Request } from "express";
import { RequirePermissions } from "../../auth/decorators/require-permissions.decorator.js";
import { PermissionsGuard } from "../../auth/guards/permissions.guard.js";
import { PERMISSION_KEYS } from "../../auth/permissions/permission-keys.js";
import { CreateSaleDto, ListSalesDto } from "./dto/index.js";
import type { SaleEntity } from "./entities/sale.entity.js";
import type {
	PaginatedResult,
	SaleActor,
	SaleWithItems,
} from "./interfaces/sale-filters.interface.js";
import { SalesService } from "./sales.service.js";

interface AuthenticatedRequest extends Request {
	user: {
		userId: string;
		roleSlug: string;
	};
}

function actorOf(req: AuthenticatedRequest): SaleActor {
	return { userId: req.user.userId, role: req.user.roleSlug };
}

@Controller("sales")
@UseGuards(PermissionsGuard)
export class SalesController {
	constructor(private readonly salesService: SalesService) {}

	@Get()
	@RequirePermissions(PERMISSION_KEYS.SALES_READ_OWN)
	async findAll(
		@Query() query: ListSalesDto,
		@Req() req: AuthenticatedRequest,
	): Promise<PaginatedResult<SaleEntity>> {
		return this.salesService.findAll(query, actorOf(req));
	}

	@Get(":id")
	@RequirePermissions(PERMISSION_KEYS.SALES_READ_OWN)
	async findOne(
		@Param("id") id: string,
		@Req() req: AuthenticatedRequest,
	): Promise<SaleWithItems> {
		return this.salesService.findOne(id, actorOf(req));
	}

	@Post()
	@RequirePermissions(PERMISSION_KEYS.SALES_CREATE)
	async create(
		@Body() dto: CreateSaleDto,
		@Req() req: AuthenticatedRequest,
	): Promise<SaleWithItems> {
		return this.salesService.create(dto, actorOf(req));
	}

	/** Resubmit after a rejection: replaces the customer and lines (BR-SAL-06). */
	@Put(":id")
	@RequirePermissions(PERMISSION_KEYS.SALES_CREATE)
	async update(
		@Param("id") id: string,
		@Body() dto: CreateSaleDto,
		@Req() req: AuthenticatedRequest,
	): Promise<SaleWithItems> {
		return this.salesService.update(id, dto, actorOf(req));
	}
}
