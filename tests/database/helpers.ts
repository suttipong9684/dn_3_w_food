import "dotenv/config";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createPrismaClient } from "@/lib/prisma-client";

export const repoRoot = fileURLToPath(new URL("../..", import.meta.url));

export function getTestDatabaseUrl(): string {
  const testDatabaseUrl = process.env.TEST_DATABASE_URL;

  if (!testDatabaseUrl) {
    throw new Error("TEST_DATABASE_URL must be set to run database tests.");
  }

  const developmentDatabaseUrl = process.env.DATABASE_URL;

  if (
    developmentDatabaseUrl &&
    new URL(developmentDatabaseUrl).pathname === new URL(testDatabaseUrl).pathname
  ) {
    throw new Error(
      "TEST_DATABASE_URL must point to a different database than DATABASE_URL.",
    );
  }

  return testDatabaseUrl;
}

export function createTestPrismaClient() {
  return createPrismaClient(getTestDatabaseUrl());
}

export function runSeedScript(envOverrides: Record<string, string> = {}) {
  return spawnSync(
    process.execPath,
    [
      path.join(repoRoot, "node_modules", "tsx", "dist", "cli.mjs"),
      path.join(repoRoot, "prisma", "seed.ts"),
    ],
    {
      cwd: repoRoot,
      env: {
        ...process.env,
        DATABASE_URL: getTestDatabaseUrl(),
        ...envOverrides,
      },
      encoding: "utf8",
    },
  );
}
