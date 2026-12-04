import "reflect-metadata";
import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Logger, LoggerErrorInterceptor } from "nestjs-pino";
import { AppModule } from "./app.module.js";
import { useRealClientIp } from "./common/utils/client-ip.js";

async function bootstrap() {
	const port = Number(process.env.PORT) || 4000;
	const app = await NestFactory.create<NestExpressApplication>(AppModule, {
		bufferLogs: true,
	});
	// req.ip (login throttle, login logs) comes from Railway's X-Real-IP; see client-ip.ts.
	app.use(useRealClientIp);
	app.useLogger(app.get(Logger));
	app.useGlobalInterceptors(new LoggerErrorInterceptor());
	app.enableShutdownHooks();
	app.useGlobalPipes(
		new ValidationPipe({
			forbidNonWhitelisted: true,
			whitelist: true,
			transform: true,
		}),
	);
	app.setGlobalPrefix("api");
	await app.listen(port);

	app.get(Logger).log(`Server on port ${port}`, "Bootstrap");
}
bootstrap();
