import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { config } from "dotenv";
import { PrismaClient, UserRole } from "../generated/prisma/client.js";

config();

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
	throw new Error("DATABASE_URL environment variable is not set");
}

const prisma = new PrismaClient({
	adapter: new PrismaPg({ connectionString }),
});

// Development password for every seeded user (documented in README.md).
const DEV_PASSWORD = "Ayv12345";
const BCRYPT_ROUNDS = 12;

// Same ids as the init migration, which already inserts these rows.
const WAREHOUSES = [
	{ id: "warehouse-1", name: "Bodega 1" },
	{ id: "warehouse-2", name: "Bodega 2" },
];

const USERS = [
	{ username: "admin", fullName: "Administrador A&V", role: UserRole.ADMIN },
	{ username: "vendedor", fullName: "Vendedor A&V", role: UserRole.SELLER },
	{
		username: "inventario",
		fullName: "Encargada de inventario A&V",
		role: UserRole.INVENTORY,
	},
	{
		username: "facturador",
		fullName: "Facturadora A&V",
		role: UserRole.BILLING,
	},
];

const BRANDS = ["Samsung", "LG", "Mabe", "Oster", "Panasonic"];

const SUPPLIERS = [
	{
		name: "Distribuidora Electro Centro S.A.",
		ruc: "J0310000012345",
		phone: "2250-1000",
		address: "Managua, km 4 carretera a Masaya",
		contactName: "Roberto García",
		email: "ventas@electrocentro.com.ni",
	},
	{
		name: "Importaciones del Hogar S.A.",
		ruc: "J0310000067890",
		phone: "2266-2000",
		address: "Managua, Pista Jean Paul Genie",
		contactName: "Ana López",
		email: "pedidos@importhogar.com.ni",
	},
];

const PRODUCTS = [
	{
		barcode: "8806090123456",
		name: "Refrigerador Samsung 14 pies No Frost",
		brand: "Samsung",
		features: "396 L, No Frost, inverter, dispensador de agua",
		cost: 18500,
		price: 24900,
		warrantyMonths: 24,
		lowStockThreshold: 2,
	},
	{
		barcode: "8806084123457",
		name: "Refrigerador LG 11 pies Smart Inverter",
		brand: "LG",
		features: "312 L, compresor Smart Inverter, luz LED",
		cost: 15200,
		price: 20500,
		warrantyMonths: 24,
		lowStockThreshold: 2,
	},
	{
		barcode: "7501234500018",
		name: "Lavadora Mabe 17 kg carga superior",
		brand: "Mabe",
		features: "17 kg, 8 ciclos, tina de acero inoxidable",
		cost: 11800,
		price: 15900,
		warrantyMonths: 12,
		lowStockThreshold: 3,
	},
	{
		barcode: "8806090123463",
		name: "Lavadora Samsung 19 kg Wobble",
		brand: "Samsung",
		features: "19 kg, tecnología Wobble, motor Digital Inverter",
		cost: 14500,
		price: 19500,
		warrantyMonths: 24,
		lowStockThreshold: 2,
	},
	{
		barcode: "7501234500025",
		name: "Cocina Mabe 30 pulgadas 6 quemadores",
		brand: "Mabe",
		features: "Gas, 6 quemadores, horno con encendido eléctrico",
		cost: 9800,
		price: 13200,
		warrantyMonths: 12,
		lowStockThreshold: 2,
	},
	{
		barcode: "8806084123464",
		name: 'Smart TV LG 55" 4K UHD',
		brand: "LG",
		features: "55 pulgadas, 4K, webOS, HDR10",
		cost: 16800,
		price: 22900,
		warrantyMonths: 12,
		lowStockThreshold: 3,
	},
	{
		barcode: "8806090123470",
		name: 'Smart TV Samsung 43" Full HD',
		brand: "Samsung",
		features: "43 pulgadas, Full HD, Tizen",
		cost: 9900,
		price: 13500,
		warrantyMonths: 12,
		lowStockThreshold: 3,
	},
	{
		barcode: "0053891123451",
		name: "Licuadora Oster 10 velocidades",
		brand: "Oster",
		features: "Vaso de vidrio 1.25 L, 600 W",
		cost: 1650,
		price: 2390,
		warrantyMonths: 6,
		lowStockThreshold: 5,
	},
	{
		barcode: "0053891123468",
		name: "Freidora de aire Oster 4 L",
		brand: "Oster",
		features: "4 L, control digital, 1500 W",
		cost: 2900,
		price: 3990,
		warrantyMonths: 6,
		lowStockThreshold: 5,
	},
	{
		barcode: "4901234123452",
		name: "Microondas Panasonic 1.2 pies",
		brand: "Panasonic",
		features: "1.2 pies cúbicos, 1100 W, inverter",
		cost: 3800,
		price: 5200,
		warrantyMonths: 12,
		lowStockThreshold: 3,
	},
];

async function clearTables() {
	// Children first. Warehouses and document sequences stay: the migration owns them.
	await prisma.$transaction([
		prisma.loginAttempt.deleteMany(),
		prisma.userAuditLog.deleteMany(),
		prisma.invoice.deleteMany(),
		prisma.saleItem.deleteMany(),
		prisma.sale.deleteMany(),
		prisma.inventoryMovement.deleteMany(),
		prisma.inventoryEntryItem.deleteMany(),
		prisma.inventoryEntry.deleteMany(),
		prisma.stock.deleteMany(),
		prisma.priceHistory.deleteMany(),
		prisma.productImage.deleteMany(),
		prisma.product.deleteMany(),
		prisma.brand.deleteMany(),
		prisma.supplier.deleteMany(),
		prisma.customer.deleteMany(),
		prisma.user.deleteMany(),
	]);
}

async function main() {
	console.log("Clearing tables...");
	await clearTables();

	// Invoices were deleted, so the counter starts over.
	await prisma.documentSequence.upsert({
		where: { key: "INVOICE" },
		create: { key: "INVOICE", lastValue: 0 },
		update: { lastValue: 0 },
	});
	for (const warehouse of WAREHOUSES) {
		await prisma.warehouse.upsert({
			where: { name: warehouse.name },
			create: warehouse,
			update: {},
		});
	}
	const warehouses = await prisma.warehouse.findMany();

	const password = await bcrypt.hash(DEV_PASSWORD, BCRYPT_ROUNDS);
	for (const user of USERS) {
		await prisma.user.create({
			data: {
				...user,
				// TODO(T-004): drop the email once login uses the username.
				email: `${user.username}@ayv.test`,
				password,
			},
		});
	}
	console.log(`Users: ${USERS.map((u) => u.username).join(", ")}`);

	const brandIds = new Map<string, string>();
	for (const name of BRANDS) {
		const brand = await prisma.brand.create({ data: { name } });
		brandIds.set(name, brand.id);
	}

	await prisma.supplier.createMany({ data: SUPPLIERS });

	for (const { brand, ...product } of PRODUCTS) {
		const brandId = brandIds.get(brand);
		if (!brandId) throw new Error(`Unknown brand in seed: ${brand}`);
		await prisma.product.create({
			data: {
				...product,
				brandId,
				stocks: {
					create: warehouses.map((w) => ({ warehouseId: w.id, quantity: 0 })),
				},
			},
		});
	}

	console.log(
		`Seed done: ${BRANDS.length} brands, ${SUPPLIERS.length} suppliers, ${PRODUCTS.length} products, ${warehouses.length} warehouses.`,
	);
}

main()
	.catch((e) => {
		console.error(e);
		process.exit(1);
	})
	.finally(async () => {
		await prisma.$disconnect();
	});
