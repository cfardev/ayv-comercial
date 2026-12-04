import {
	type ArgumentsHost,
	Catch,
	ConflictException,
	type ExceptionFilter,
	HttpException,
	HttpStatus,
} from "@nestjs/common";
import { HttpAdapterHost } from "@nestjs/core";
import { Prisma } from "../../../generated/prisma/client.js";

type HttpExceptionResponse = {
	message?: string | string[];
	error?: string;
	[key: string]: unknown;
};

@Catch()
export class CatchEverythingFilter implements ExceptionFilter {
	constructor(private readonly httpAdapterHost: HttpAdapterHost) {}

	catch(error: unknown, host: ArgumentsHost): void {
		// Two simultaneous inserts can both pass a service's duplicate check; the unique index rejects one.
		const exception =
			error instanceof Prisma.PrismaClientKnownRequestError &&
			error.code === "P2002"
				? new ConflictException("Ya existe un registro con esos datos.")
				: error;
		const { httpAdapter } = this.httpAdapterHost;
		const ctx = host.switchToHttp();
		const request = ctx.getRequest<{
			method?: string;
			id?: string | number;
			params?: Record<string, unknown>;
			query?: Record<string, unknown>;
		}>();

		const httpStatus =
			exception instanceof HttpException
				? exception.getStatus()
				: HttpStatus.INTERNAL_SERVER_ERROR;

		const path = httpAdapter.getRequestUrl(request);
		const method = request.method ?? "UNKNOWN";
		const requestId = request.id;
		const isProduction = process.env.NODE_ENV === "production";

		const responseBody: Record<string, unknown> = {
			statusCode: httpStatus,
			timestamp: new Date().toISOString(),
			path,
			method,
			requestId,
		};

		if (exception instanceof HttpException) {
			const exceptionResponse = exception.getResponse();

			if (typeof exceptionResponse === "string") {
				responseBody.message = exceptionResponse;
			} else {
				const parsedResponse = exceptionResponse as HttpExceptionResponse;
				responseBody.message = parsedResponse.message ?? exception.message;
				responseBody.error = parsedResponse.error ?? exception.name;
				responseBody.details = exceptionResponse;
			}
		} else if (isProduction) {
			// Unexpected errors can carry SQL or stack details; pino-http logs the real error.
			responseBody.message = "Error interno del servidor";
			responseBody.error = "InternalServerError";
		} else if (exception instanceof Error) {
			responseBody.message = exception.message;
			responseBody.error = exception.name;
		} else {
			responseBody.message = "Internal server error";
			responseBody.error = "UnknownError";
		}

		if (!isProduction) {
			responseBody.context = {
				params: request.params ?? {},
				query: request.query ?? {},
			};

			if (exception instanceof Error) {
				responseBody.stack = exception.stack;
			}
		}

		httpAdapter.reply(ctx.getResponse(), responseBody, httpStatus);
	}
}
