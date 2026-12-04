import type { StockItem } from "@/modules/inventory-stock/types/api.js";
import type { Sale, SalePayload } from "../types/api.js";
import type { SaleFormValues, SaleLineValues } from "../types/schema.js";
import { type PricedLine, type RuleLine, toCents } from "./sale-rules.js";

/**
 * A new line for a picked product: 1 unit, no discount, from the warehouse with
 * the most stock among those the product does not already use in the sale.
 */
export function newSaleLine(
	product: StockItem,
	usedWarehouseIds: string[] = [],
): SaleLineValues {
	const fullest = product.stocks
		.filter((s) => !usedWarehouseIds.includes(s.warehouseId))
		.reduce<StockItem["stocks"][number] | null>(
			(best, s) => (best && best.quantity >= s.quantity ? best : s),
			null,
		);
	return {
		product,
		warehouseId: fullest?.warehouseId ?? "",
		quantity: "1",
		unitDiscount: "",
	};
}

/** Form lines as the rules read them; incomplete values count as 0. */
export function ruleLines(items: SaleLineValues[]): (RuleLine & PricedLine)[] {
	return items.map((item) => ({
		productId: item.product.id,
		quantity: /^[1-9]\d*$/.test(item.quantity.trim())
			? Number(item.quantity)
			: 0,
		unitPriceCents: toCents(item.product.price),
		unitDiscountCents: toCents(item.unitDiscount),
	}));
}

export function buildSalePayload(values: SaleFormValues): SalePayload {
	const address = values.shippingAddress.trim();
	return {
		customerId: values.customerId,
		...(values.withShipping && address ? { shippingAddress: address } : {}),
		items: values.items.map((item) => ({
			productId: item.product.id,
			warehouseId: item.warehouseId,
			quantity: Number(item.quantity),
			unitDiscount: Number(item.unitDiscount || 0),
		})),
	};
}

/**
 * A rejected sale back in the form. Prices and stock come from the current
 * stock rows (the API re-prices on resubmit, BR-SAL-01); lines whose product
 * is no longer for sale are left out.
 */
export function saleToFormValues(
	sale: Sale,
	products: StockItem[],
): SaleFormValues {
	const byId = new Map(products.map((p) => [p.id, p]));
	return {
		customerId: sale.customerId,
		withShipping: sale.shippingAddress !== null,
		shippingAddress: sale.shippingAddress ?? "",
		items: (sale.items ?? []).flatMap((item) => {
			const product = byId.get(item.productId);
			return product
				? [
						{
							product,
							warehouseId: item.warehouseId,
							quantity: String(item.quantity),
							unitDiscount: toCents(item.unitDiscount) ? item.unitDiscount : "",
						},
					]
				: [];
		}),
	};
}
