import "dotenv/config";

export interface AppConfig {
  readonly nodeEnv: string;
  readonly port: number;
  readonly host: string;
  readonly apiPrefix: string;
  readonly logLevel: string;
  readonly corsOrigin: string;
}

export interface DatabaseConfig {
  readonly host: string;
  readonly port: number;
  readonly name: string;
  readonly user: string;
  readonly password: string;
  readonly ssl: boolean;
  readonly logging: boolean;
  readonly synchronize: boolean;
}

export interface RedisConfig {
  readonly host: string;
  readonly port: number;
  readonly password: string;
  readonly db: number;
  readonly keyPrefix: string;
}

export interface NatsConfig {
  readonly url: string;
  readonly token: string;
}

export interface JwtConfig {
  readonly secret: string;
  readonly accessTokenExpiresIn: number;
  readonly refreshTokenExpiresIn: number;
  readonly issuer: string;
}

export interface SecurityConfig {
  readonly bcryptRounds: number;
  readonly rateLimitMax: number;
  readonly rateLimitWindowMs: number;
}

export interface Config {
  readonly app: AppConfig;
  readonly database: DatabaseConfig;
  readonly redis: RedisConfig;
  readonly nats: NatsConfig;
  readonly jwt: JwtConfig;
  readonly security: SecurityConfig;
}

function envString(key: string, defaultValue?: string): string {
  const value = process.env[key] ?? defaultValue;
  if (value === undefined) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

function envInt(key: string, defaultValue?: number): number {
  const raw = process.env[key];
  if (raw === undefined) {
    if (defaultValue === undefined) {
      throw new Error(`Missing required environment variable: ${key}`);
    }
    return defaultValue;
  }
  const parsed = parseInt(raw, 10);
  if (isNaN(parsed)) {
    throw new Error(`Environment variable ${key} must be a valid integer, got: ${raw}`);
  }
  return parsed;
}

function envBool(key: string, defaultValue?: boolean): boolean {
  const raw = process.env[key];
  if (raw === undefined) {
    if (defaultValue === undefined) {
      throw new Error(`Missing required environment variable: ${key}`);
    }
    return defaultValue;
  }
  return raw === "true" || raw === "1";
}

export function loadConfig(): Config {
  return {
    app: {
      nodeEnv: envString("NODE_ENV", "development"),
      port: envInt("PORT", 5000),
      host: envString("HOST", "0.0.0.0"),
      apiPrefix: envString("API_PREFIX", "/api/v1"),
      logLevel: envString("LOG_LEVEL", "info"),
      corsOrigin: envString("CORS_ORIGIN", "http://localhost:3000"),
    },
    database: {
      host: envString("DB_HOST", "localhost"),
      port: envInt("DB_PORT", 5432),
      name: envString("DB_NAME", "eaf"),
      user: envString("DB_USER", "eaf"),
      password: envString("DB_PASSWORD", "eaf_secret"),
      ssl: envBool("DB_SSL", false),
      logging: envBool("DB_LOGGING", false),
      synchronize: envBool("DB_SYNCHRONIZE", false),
    },
    redis: {
      host: envString("REDIS_HOST", "localhost"),
      port: envInt("REDIS_PORT", 6379),
      password: envString("REDIS_PASSWORD", ""),
      db: envInt("REDIS_DB", 0),
      keyPrefix: envString("REDIS_KEY_PREFIX", "eaf:"),
    },
    nats: {
      url: envString("NATS_URL", "nats://localhost:4222"),
      token: envString("NATS_TOKEN", ""),
    },
    jwt: {
      secret: envString("JWT_SECRET", "change-me-to-a-strong-secret-in-production"),
      accessTokenExpiresIn: envInt("JWT_ACCESS_TOKEN_EXPIRES_IN", 3600),
      refreshTokenExpiresIn: envInt("JWT_REFRESH_TOKEN_EXPIRES_IN", 604800),
      issuer: envString("JWT_ISSUER", "eaf-api"),
    },
    security: {
      bcryptRounds: envInt("BCRYPT_ROUNDS", 12),
      rateLimitMax: envInt("RATE_LIMIT_MAX", 100),
      rateLimitWindowMs: envInt("RATE_LIMIT_WINDOW_MS", 60000),
    },
  };
}

/** Singleton configuration instance */
let _config: Config | null = null;

export function getConfig(): Config {
  if (!_config) {
    _config = loadConfig();
  }
  return _config;
}
