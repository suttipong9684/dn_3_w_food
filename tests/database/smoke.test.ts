import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (!testDatabaseUrl) {
  throw new Error("TEST_DATABASE_URL must be set to run database tests.");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: testDatabaseUrl }),
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("Prisma Client database connection", () => {
  it("connects to the isolated test PostgreSQL database", async () => {
    const rows = await prisma.$queryRaw<{ databaseName: string }[]>`
      SELECT current_database() AS "databaseName"
    `;

    expect(rows).toEqual([{ databaseName: "dn_workshop_test" }]);
  });
});
