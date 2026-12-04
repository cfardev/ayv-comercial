import { Transform, type TransformFnParams } from "class-transformer";
import { IsString, Length } from "class-validator";

const trim = ({ value }: TransformFnParams) =>
	typeof value === "string" ? value.trim() : value;

/** Body of `POST /sales/:id/reject` (BR-SAL-06: the reason is required). */
export class RejectSaleDto {
	@Transform(trim)
	@IsString({ message: "Escribe el motivo del rechazo." })
	@Length(5, 300, {
		message: "El motivo debe tener entre 5 y 300 caracteres.",
	})
	reason!: string;
}
