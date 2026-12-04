import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
	PrismaClient,
	UserRole,
	UserStatus,
} from "../../../generated/prisma/client.js";
import type { PrismaService } from "../../common/prisma/prisma.service.js";
import { LAST_ADMIN, UsersService } from "./users.service.js";

// Needs a real, local, migrated Postgres with no active admin: specs/qa/scripts/last-admin.sh.
// `pnpm run verify` has no database, so it skips this file.
const url = process.env.TEST_DATABASE_URL;
const activeAdmins = { role: UserRole.ADMIN, status: UserStatus.ACTIVE };

describe.skipIf(!url)("UsersService on real Postgres", () => {
	let prisma: PrismaClient;
	let service: UsersService;
	let ids: string[] = [];

	beforeAll(async () => {
		if (!/@(127\.0\.0\.1|localhost):/.test(url ?? "")) {
			throw new Error("TEST_DATABASE_URL must point at a local database");
		}
		prisma = new PrismaClient({
			adapter: new PrismaPg({ connectionString: url }),
		});
		service = new UsersService(prisma as unknown as PrismaService);
		expect(await prisma.user.count({ where: activeAdmins })).toBe(0);
		ids = await Promise.all(
			["race.a", "race.b"].map(
				async (username) =>
					(
						await prisma.user.create({
							data: {
								fullName: username,
								username,
								password: "-",
								role: UserRole.ADMIN,
							},
						})
					).id,
			),
		);
	});

	afterAll(async () => {
		await prisma?.userAuditLog.deleteMany({ where: { userId: { in: ids } } });
		await prisma?.user.deleteMany({ where: { id: { in: ids } } });
		await prisma?.$disconnect();
	});

	it.each([
		{
			action: "demote",
			act: (target: string, actor: string) =>
				service.update(target, { role: UserRole.SELLER }, actor),
		},
		{
			action: "deactivate",
			act: (target: string, actor: string) => service.deactivate(target, actor),
		},
	])("last admin: when the only two admins $action each other at once, one passes and the other gets 400", async ({
		act,
	}) => {
		const [a, b] = ids;
		for (let round = 0; round < 20; round++) {
			await prisma.user.updateMany({
				where: { id: { in: ids } },
				data: activeAdmins,
			});

			const results = await Promise.allSettled([act(a, b), act(b, a)]);

			const rejected = results.filter((r) => r.status === "rejected");
			expect(rejected).toHaveLength(1);
			expect(rejected[0].reason).toMatchObject({
				status: 400,
				message: LAST_ADMIN,
			});
			expect(await prisma.user.count({ where: activeAdmins })).toBe(1);
		}
	});
});
