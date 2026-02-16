import { DataSource, type DataSourceOptions } from "typeorm";
import { getConfig } from "./config.js";
import { UserEntity } from "../modules/users/entity.js";
import { OrganizationEntity } from "../modules/organizations/entity.js";
import { TeamEntity, TeamMemberEntity } from "../modules/teams/entity.js";
import { DeviceEntity } from "../modules/devices/entity.js";
import { RoleEntity, PermissionEntity, RolePermissionEntity, UserRoleEntity } from "../modules/roles/entity.js";
import { ApiKeyEntity } from "../modules/api-keys/entity.js";
import { RefreshTokenEntity } from "../modules/identity/entity.js";

export const entities = [
  UserEntity,
  OrganizationEntity,
  TeamEntity,
  TeamMemberEntity,
  DeviceEntity,
  RoleEntity,
  PermissionEntity,
  RolePermissionEntity,
  UserRoleEntity,
  ApiKeyEntity,
  RefreshTokenEntity,
];

export function createDataSourceOptions(overrides?: Partial<DataSourceOptions>): DataSourceOptions {
  const config = getConfig();

  return {
    type: "postgres",
    host: config.database.host,
    port: config.database.port,
    database: config.database.name,
    username: config.database.user,
    password: config.database.password,
    ssl: config.database.ssl ? { rejectUnauthorized: false } : false,
    logging: config.database.logging,
    synchronize: config.database.synchronize,
    entities,
    migrations: ["src/migrations/*.ts"],
    ...overrides,
  } as DataSourceOptions;
}

let _dataSource: DataSource | null = null;

export async function initializeDatabase(): Promise<DataSource> {
  if (_dataSource?.isInitialized) {
    return _dataSource;
  }

  _dataSource = new DataSource(createDataSourceOptions());
  await _dataSource.initialize();
  return _dataSource;
}

export function getDataSource(): DataSource {
  if (!_dataSource?.isInitialized) {
    throw new Error("Database has not been initialized. Call initializeDatabase() first.");
  }
  return _dataSource;
}

export async function closeDatabase(): Promise<void> {
  if (_dataSource?.isInitialized) {
    await _dataSource.destroy();
    _dataSource = null;
  }
}

/** Default export for TypeORM CLI */
export default new DataSource(createDataSourceOptions());
