import { z } from "zod";
import type { StockItem } from "@/modules/inventory-stock/types/api.js";
import { formatMoney } from "@/modules/products/utils/format-money.js";
import { toCents } from "../utils/sale-rules.js";

/**
 * Quantity and discount stay strings in the form; `buildSalePayload` converts them.
 * `product` is the stock row picked in the search: price and stock per warehouse.
 */
export const saleLineSchema = z
	.object({
		product: z.custom<StockItem>(),
		warehouseId: z.string().min(1, "Elige la bodega"),
		quantity: z
			.string()
			.trim()
			.regex(/^[1-9]\d*$/, "Cantidad entera de 1 o más"),
		unitDiscount: z
			.string()
			.trim()
			.regex(/^(\d+(\.\d{1,2})?)?$/, "Descuento de 0 o más, hasta 2 decimales"),
	})
	.superRefine((line, ctx) => {
		const available =
			line.product.stocks.find((s) => s.warehouseId === line.warehouseId)
				?.quantity ?? 0;
		if (Number(line.quantity) > available) {
			ctx.addIssue({
				code: "custom",
				path: ["quantity"],
				message:
					available === 0
						? "Sin existencias en esta bodega"
						: `Solo hay ${available} en esta bodega`,
			});
		}
		// BR-SAL-02
		if (toCents(line.unitDiscount) > toCents(line.product.price)) {
			ctx.addIssue({
				code: "custom",
				path: ["unitDiscount"],
				message: `No puede superar el precio (${formatMoney(line.product.price)})`,
			});
		}
	});

export const saleFormSchema = z
	.object({
		customerId: z.string().min(1, "Selecciona un cliente"),
		withShipping: z.boolean(),
		shippingAddress: z.string().trim().max(500, "Máximo 500 caracteres"),
		items: z
			.array(saleLineSchema)
			.min(1, "Agrega al menos un producto")
			.superRefine((items, ctx) => {
				const seen = new Set<string>();
				items.forEach((item, index) => {
					const key = `${item.product.id}:${item.warehouseId}`;
					if (item.warehouseId && seen.has(key)) {
						ctx.addIssue({
							code: "custom",
							path: [index, "warehouseId"],
							message: "Este producto ya está en otra línea con esta bodega",
						});
					}
					seen.add(key);
				});
			}),
	})
	.superRefine((values, ctx) => {
		// BR-SAL-09: the address is optional, but a sale with shipping needs one.
		if (values.withShipping && !values.shippingAddress) {
			ctx.addIssue({
				code: "custom",
				path: ["shippingAddress"],
				message: "Escribe la dirección de envío",
			});
		}
	});

export type SaleFormValues = z.infer<typeof saleFormSchema>;
export type SaleLineValues = z.infer<typeof saleLineSchema>;
