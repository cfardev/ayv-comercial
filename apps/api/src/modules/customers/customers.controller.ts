import {
	Body,
	Controller,
	Get,
	HttpCode,
	HttpStatus,
	Param,
	Patch,
	Post,
	Query,
	Req,
	UseGuards,
} from "@nestjs/common";
import type { Request } from "express";
import { RequirePermissions } from "../../auth/decorators/require-permissions.decorator.js";
import { PermissionsGuard } from "../../auth/guards/permissions.guard.js";
import { PERMISSION_KEYS } from "../../auth/permissions/permission-keys.js";
import { CustomersService } from "./customers.service.js";
import { CreateCustomerDto } from "./dto/create-customer.dto.js";
import { ListCustomersDto } from "./dto/list-customers.dto.js";
import { SearchCustomersDto } from "./dto/search-customers.dto.js";
import { UpdateCustomerDto } from "./dto/update-customer.dto.js";
import type { CustomerEntity } from "./entities/customer.entity.js";
import type { PaginatedResult } from "./interfaces/customer-filters.interface.js";

interface AuthenticatedRequest extends Request {
	user: {
		userId: string;
		email: string;
	};
}

@Controller("customers")
@UseGuards(PermissionsGuard)
export class CustomersController {
	constructor(private readonly customersService: CustomersService) {}

	@Get()
	@RequirePermissions(PERMISSION_KEYS.CUSTOMERS_READ)
	async findAll(
		@Query() query: ListCustomersDto,
	): Promise<PaginatedResult<CustomerEntity>> {
		return this.customersService.findAll(query);
	}

	// Declared before ":id" so "search" is not taken as an id.
	@Get("search")
	@RequirePermissions(PERMISSION_KEYS.CUSTOMERS_READ)
	async search(@Query() query: SearchCustomersDto): Promise<CustomerEntity[]> {
		return this.customersService.search(query.q);
	}

	@Get(":id")
	@RequirePermissions(PERMISSION_KEYS.CUSTOMERS_READ)
	async findOne(@Param("id") id: string): Promise<CustomerEntity> {
		return this.customersService.findOne(id);
	}

	@Post()
	@HttpCode(HttpStatus.CREATED)
	@RequirePermissions(PERMISSION_KEYS.CUSTOMERS_CREATE)
	async create(
		@Body() dto: CreateCustomerDto,
		@Req() req: AuthenticatedRequest,
	): Promise<CustomerEntity> {
		return this.customersService.create(dto, req.user.userId);
	}

	@Patch(":id")
	@RequirePermissions(PERMISSION_KEYS.CUSTOMERS_UPDATE)
	async update(
		@Param("id") id: string,
		@Body() dto: UpdateCustomerDto,
		@Req() req: AuthenticatedRequest,
	): Promise<CustomerEntity> {
		return this.customersService.update(id, dto, req.user.userId);
	}

	@Post(":id/deactivate")
	@HttpCode(HttpStatus.OK)
	@RequirePermissions(PERMISSION_KEYS.CUSTOMERS_DEACTIVATE)
	async deactivate(
		@Param("id") id: string,
		@Req() req: AuthenticatedRequest,
	): Promise<CustomerEntity> {
		return this.customersService.deactivate(id, req.user.userId);
	}

	@Post(":id/reactivate")
	@HttpCode(HttpStatus.OK)
	@RequirePermissions(PERMISSION_KEYS.CUSTOMERS_REACTIVATE)
	async reactivate(
		@Param("id") id: string,
		@Req() req: AuthenticatedRequest,
	): Promise<CustomerEntity> {
		return this.customersService.reactivate(id, req.user.userId);
	}
}
