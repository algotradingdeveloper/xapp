import "reflect-metadata";
import { DataSource } from "typeorm";
import { beforeAll, afterAll, beforeEach } from "vitest";
import { entities } from "../src/core/database.js";

/**
 * Test setup that creates an in-memory SQLite database for fast unit/integration tests.
 * For PostgreSQL-specific tests, use a real test database instead.
 */

let testDataSource: DataSource;

/**
 * Creates a fresh test DataSource using SQLite in-memory.
 * Note: Some PostgreSQL-specific features (jsonb, uuid generation) are not
 * available in SQLite. For full integration tests, configure a test PostgreSQL
 * database via environment variables.
 */
export async function createTestDataSource(): Promise<DataSource> {
  testDataSource = new DataSource({
    type: "better-sqlite3",
    database: ":memory:",
    synchronize: true,
    dropSchema: true,
    entities,
    logging: false,
  });

  await testDataSource.initialize();
  return testDataSource;
}

export function getTestDataSource(): DataSource {
  if (!testDataSource?.isInitialized) {
    throw new Error("Test DataSource not initialized. Call createTestDataSource() first.");
  }
  return testDataSource;
}

/**
 * Clears all tables between tests.
 */
export async function clearDatabase(): Promise<void> {
  if (!testDataSource?.isInitialized) return;

  const entityMetadatas = testDataSource.entityMetadatas;
  for (const entity of entityMetadatas) {
    const repository = testDataSource.getRepository(entity.name);
    await repository.clear();
  }
}

/**
 * Standard test lifecycle hooks.
 * Import and call this in test files that need database access.
 */
export function setupTestDatabase(): void {
  beforeAll(async () => {
    await createTestDataSource();
  });

  afterAll(async () => {
    if (testDataSource?.isInitialized) {
      await testDataSource.destroy();
    }
  });

  beforeEach(async () => {
    await clearDatabase();
  });
}

/**
 * Helper: Create a mock authenticated user for testing.
 */
export function createMockUser(overrides?: Partial<{
  id: string;
  email: string;
  organizationId: string;
  roles: string[];
}>): {
  id: string;
  email: string;
  organizationId: string;
  roles: string[];
} {
  return {
    id: overrides?.id ?? "00000000-0000-0000-0000-000000000001",
    email: overrides?.email ?? "test@example.com",
    organizationId: overrides?.organizationId ?? "00000000-0000-0000-0000-000000000010",
    roles: overrides?.roles ?? ["org_admin"],
  };
}
