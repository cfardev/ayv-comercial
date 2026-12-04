import {
	Body,
	Controller,
	Get,
	HttpCode,
	HttpStatus,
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
import {
	CreateSaleDto,
	ListPendingSalesDto,
	ListSalesDto,
	RejectSaleDto,
} from "./dto/index.js";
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

	/** D-05: the authorization queue. Declared before `:id` so the path is not read as an id. */
	@Get("pending-authorization")
	@RequirePermissions(PERMISSION_KEYS.SALES_AUTHORIZE)
	async findPendingAuthorization(
		@Query() query: ListPendingSalesDto,
	): Promise<PaginatedResult<SaleWithItems>> {
		return this.salesService.findPendingAuthorization(query);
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

	@Post(":id/authorize")
	@HttpCode(HttpStatus.OK)
	@RequirePermissions(PERMISSION_KEYS.SALES_AUTHORIZE)
	async authorize(
		@Param("id") id: string,
		@Req() req: AuthenticatedRequest,
	): Promise<SaleWithItems> {
		return this.salesService.authorize(id, actorOf(req));
	}

	@Post(":id/reject")
	@HttpCode(HttpStatus.OK)
	@RequirePermissions(PERMISSION_KEYS.SALES_AUTHORIZE)
	async reject(
		@Param("id") id: string,
		@Body() dto: RejectSaleDto,
		@Req() req: AuthenticatedRequest,
	): Promise<SaleWithItems> {
		return this.salesService.reject(id, dto.reason, actorOf(req));
	}
}
