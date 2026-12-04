import type {
	CreateProductPayload,
	UpdateProductPayload,
} from "../types/api.js";
import type { ProductFormValues } from "../types/schema.js";

function mapImages(values: ProductFormValues) {
	return values.images.map((img, i) => ({
		url: img.url,
		fileKey: img.fileKey,
		sortOrder: img.sortOrder ?? i,
	}));
}

function mapBrand(values: ProductFormValues) {
	if (values.brandMode === "existing") {
		return {
			brandMode: "existing" as const,
			brandId: values.brandId,
		};
	}
	return {
		brandMode: "new" as const,
		newBrandName: values.newBrandName.trim(),
	};
}

export function buildCreateProductPayload(
	values: ProductFormValues,
): CreateProductPayload {
	return {
		barcode: values.barcode,
		name: values.name,
		features: values.features,
		cost: values.cost,
		price: values.price,
		warrantyMonths: values.warrantyMonths,
		images: mapImages(values),
		...mapBrand(values),
	};
}

/** Same as create without cost and price: the API rejects them on edit. */
export function buildUpdateProductPayload(
	values: ProductFormValues,
): UpdateProductPayload {
	const {
		cost: _cost,
		price: _price,
		...payload
	} = buildCreateProductPayload(values);
	return payload;
}
