import {
	Body,
	Controller,
	Get,
	Param,
	Post,
	Query,
	Req,
	UseGuards,
} from "@nestjs/common";
import type { Request } from "express";
import { RequirePermissions } from "../../auth/decorators/require-permissions.decorator.js";
import { PermissionsGuard } from "../../auth/guards/permissions.guard.js";
import { PERMISSION_KEYS } from "../../auth/permissions/permission-keys.js";
import {
	CreateInvoiceDto,
	ListInvoicesDto,
	ListPendingInvoicesDto,
} from "./dto/index.js";
import type {
	InvoiceEntity,
	PendingInvoiceEntity,
} from "./entities/invoice.entity.js";
import type { PaginatedResult } from "./interfaces/paginated-result.interface.js";
import { InvoicesService } from "./invoices.service.js";

interface AuthenticatedRequest extends Request {
	user: { userId: string };
}

/** BR-FAC-06: no endpoints to edit or void an invoice. */
@Controller("invoices")
@UseGuards(PermissionsGuard)
export class InvoicesController {
	constructor(private readonly invoicesService: InvoicesService) {}

	// Declared before `:id` so "pending" is not read as an id.
	@Get("pending")
	@RequirePermissions(PERMISSION_KEYS.INVOICES_CREATE)
	async findPending(
		@Query() query: ListPendingInvoicesDto,
	): Promise<PaginatedResult<PendingInvoiceEntity>> {
		return this.invoicesService.findPending(query);
	}

	@Get()
	@RequirePermissions(PERMISSION_KEYS.INVOICES_READ)
	async findAll(
		@Query() query: ListInvoicesDto,
	): Promise<PaginatedResult<InvoiceEntity>> {
		return this.invoicesService.findAll(query);
	}

	@Get(":id")
	@RequirePermissions(PERMISSION_KEYS.INVOICES_READ)
	async findOne(@Param("id") id: string): Promise<InvoiceEntity> {
		return this.invoicesService.findOne(id);
	}

	@Post()
	@RequirePermissions(PERMISSION_KEYS.INVOICES_CREATE)
	async create(
		@Body() dto: CreateInvoiceDto,
		@Req() req: AuthenticatedRequest,
	): Promise<InvoiceEntity> {
		return this.invoicesService.create(dto.saleId, req.user.userId);
	}
}
