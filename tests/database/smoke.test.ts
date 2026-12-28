import "dotenv/config";
import { afterAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "@/lib/prisma-client";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (!testDatabaseUrl) {
  throw new Error("TEST_DATABASE_URL must be set to run database tests.");
}

const prisma = createPrismaClient(testDatabaseUrl);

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
