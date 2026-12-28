import "dotenv/config";
import setupTestDatabase from "../database/global-setup";
import { runSeedScript } from "../database/helpers";

export default async function globalSetup() {
  await setupTestDatabase();

  const seedResult = runSeedScript();

  if (seedResult.status !== 0) {
    throw new Error(
      [
        "Failed to seed the test database.",
        seedResult.stdout,
        seedResult.stderr,
      ]
        .filter(Boolean)
        .join("\n"),
    );
  }
}
