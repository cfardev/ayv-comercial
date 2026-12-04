import "reflect-metadata";
import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Logger, LoggerErrorInterceptor } from "nestjs-pino";
import { AppModule } from "./app.module.js";

async function bootstrap() {
	const port = Number(process.env.PORT) || 4000;
	const app = await NestFactory.create<NestExpressApplication>(AppModule, {
		bufferLogs: true,
	});
	// Railway's edge is one proxy hop: req.ip (login throttle and login logs) is the client, not the proxy.
	app.set("trust proxy", 1);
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
