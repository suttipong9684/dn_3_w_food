import "dotenv/config";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { createPrismaClient } from "../../src/lib/prisma-client";
import { getTestDatabaseUrl, repoRoot } from "./helpers";

export default async function setup() {
  const testDatabaseUrl = getTestDatabaseUrl();
  const prisma = createPrismaClient(testDatabaseUrl);

  try {
    await prisma.$executeRawUnsafe("DROP SCHEMA IF EXISTS public CASCADE");
    await prisma.$executeRawUnsafe("CREATE SCHEMA public");
  } finally {
    await prisma.$disconnect();
  }

  const result = spawnSync(
    process.execPath,
    [
      path.join(repoRoot, "node_modules", "prisma", "build", "index.js"),
      "migrate",
      "deploy",
    ],
    {
      cwd: repoRoot,
      env: {
        ...process.env,
        DATABASE_URL: testDatabaseUrl,
      },
      encoding: "utf8",
    },
  );

  if (result.status !== 0) {
    throw new Error(
      [
        "prisma migrate deploy failed against the test database.",
        result.stdout,
        result.stderr,
      ]
        .filter(Boolean)
        .join("\n"),
    );
  }
}
