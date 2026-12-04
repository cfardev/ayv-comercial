import { IsNotEmpty, IsString } from "class-validator";

export class CreateInvoiceDto {
	@IsString()
	@IsNotEmpty({ message: "Selecciona la venta a facturar." })
	saleId!: string;
}
