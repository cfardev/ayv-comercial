import { Module } from "@nestjs/common";
import { AuthModule } from "../../auth/auth.module.js";
import { PrismaModule } from "../../common/prisma/prisma.module.js";
import { SalesController } from "./sales.controller.js";
import { SalesService } from "./sales.service.js";

@Module({
	imports: [PrismaModule, AuthModule],
	controllers: [SalesController],
	providers: [SalesService],
})
export class SalesModule {}
