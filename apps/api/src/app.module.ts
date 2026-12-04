import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { APP_FILTER, APP_GUARD } from "@nestjs/core";
import { ServeStaticModule } from "@nestjs/serve-static";
import { ThrottlerModule } from "@nestjs/throttler";
import { LoggerModule } from "nestjs-pino";
import { AppController } from "./app.controller.js";
import { AppService } from "./app.service.js";
import { AuthModule } from "./auth/auth.module.js";
import { JwtAuthGuard } from "./auth/guards/jwt-auth.guard.js";
import { CatchEverythingFilter } from "./common/filters/catch-everything.filter.js";
import { createPinoHttpOptions } from "./common/logging/pino-http.config.js";
import { PrismaModule } from "./common/prisma/prisma.module.js";
import {
	CLIENT_DIST_PATH,
	DOCS_PATH,
	MONOREPO_ROOT_ENV_FILE,
} from "./common/utils/monorepo-paths.js";
import { AlertsModule } from "./modules/alerts/alerts.module.js";
import { BrandsModule } from "./modules/brands/brands.module.js";
import { CustomersModule } from "./modules/customers/customers.module.js";
import { InventoryEntriesModule } from "./modules/inventory-entries/inventory-entries.module.js";
import { InventoryMovementsModule } from "./modules/inventory-movements/inventory-movements.module.js";
import { InventoryStockModule } from "./modules/inventory-stock/inventory-stock.module.js";
import { InvoicesModule } from "./modules/invoices/invoices.module.js";
import { ProductsModule } from "./modules/products/products.module.js";
import { ReportsModule } from "./modules/reports/reports.module.js";
import { SalesModule } from "./modules/sales/sales.module.js";
import { SuppliersModule } from "./modules/suppliers/suppliers.module.js";
import { UploadthingModule } from "./modules/uploadthing/uploadthing.module.js";
import { UsersModule } from "./modules/users/users.module.js";

@Module({
	imports: [
		ConfigModule.forRoot({
			isGlobal: true,
			envFilePath: MONOREPO_ROOT_ENV_FILE,
		}),
		LoggerModule.forRootAsync({
			imports: [ConfigModule],
			inject: [ConfigService],
			useFactory: (configService: ConfigService) => ({
				forRoutes: ["*path"],
				pinoHttp: createPinoHttpOptions(configService),
			}),
		}),
		ThrottlerModule.forRoot({
			// Read per request, after the .env loads. Only the QA scripts raise it: they log in many times from one machine.
			throttlers: [
				{
					ttl: 60000,
					limit: () => Number(process.env.LOGIN_THROTTLE_LIMIT) || 10,
				},
			],
			errorMessage: "Demasiados intentos. Espera un minuto.",
		}),
		PrismaModule,
		AuthModule,
		UsersModule,
		ProductsModule,
		InventoryEntriesModule,
		InventoryMovementsModule,
		InventoryStockModule,
		BrandsModule,
		SuppliersModule,
		CustomersModule,
		UploadthingModule,
		AlertsModule,
		SalesModule,
		InvoicesModule,
		ReportsModule,
		ServeStaticModule.forRoot(
			{
				rootPath: DOCS_PATH,
				serveRoot: "/docs",
				renderPath: "/index.html",
			},
			{
				rootPath: CLIENT_DIST_PATH,
				exclude: ["/api", "/api/*path", "/docs", "/docs/*path"],
			},
		),
	],
	controllers: [AppController],
	providers: [
		AppService,
		{
			provide: APP_FILTER,
			useClass: CatchEverythingFilter,
		},
		{
			provide: APP_GUARD,
			useClass: JwtAuthGuard,
		},
	],
})
export class AppModule {}
