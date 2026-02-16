import Redis from "ioredis";
import { getConfig } from "../core/config.js";

let _redis: Redis | null = null;

/**
 * Initializes and returns the Redis client singleton.
 */
export function initializeRedis(): Redis {
  if (_redis) {
    return _redis;
  }

  const config = getConfig();

  _redis = new Redis({
    host: config.redis.host,
    port: config.redis.port,
    password: config.redis.password || undefined,
    db: config.redis.db,
    keyPrefix: config.redis.keyPrefix,
    maxRetriesPerRequest: 3,
    retryStrategy(times: number): number | null {
      if (times > 10) return null;
      return Math.min(times * 200, 2000);
    },
    lazyConnect: true,
  });

  return _redis;
}

export function getRedis(): Redis {
  if (!_redis) {
    throw new Error("Redis has not been initialized. Call initializeRedis() first.");
  }
  return _redis;
}

export async function closeRedis(): Promise<void> {
  if (_redis) {
    await _redis.quit();
    _redis = null;
  }
}

// ──────────────────────────────────────────────
// Cache wrapper with typed operations
// ──────────────────────────────────────────────

export class CacheService {
  constructor(private readonly redis: Redis) {}

  async get<T>(key: string): Promise<T | null> {
    const raw = await this.redis.get(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  async set<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
    const serialized = JSON.stringify(value);
    if (ttlSeconds) {
      await this.redis.setex(key, ttlSeconds, serialized);
    } else {
      await this.redis.set(key, serialized);
    }
  }

  async del(key: string): Promise<void> {
    await this.redis.del(key);
  }

  async exists(key: string): Promise<boolean> {
    const result = await this.redis.exists(key);
    return result === 1;
  }

  async increment(key: string, ttlSeconds?: number): Promise<number> {
    const result = await this.redis.incr(key);
    if (ttlSeconds && result === 1) {
      await this.redis.expire(key, ttlSeconds);
    }
    return result;
  }

  async setWithExpiry(key: string, value: string, ttlSeconds: number): Promise<void> {
    await this.redis.setex(key, ttlSeconds, value);
  }

  async getAndDelete(key: string): Promise<string | null> {
    const pipeline = this.redis.pipeline();
    pipeline.get(key);
    pipeline.del(key);
    const results = await pipeline.exec();
    if (!results || !results[0]) return null;
    return results[0][1] as string | null;
  }

  /**
   * Checks health by issuing a PING command.
   */
  async healthCheck(): Promise<boolean> {
    try {
      const result = await this.redis.ping();
      return result === "PONG";
    } catch {
      return false;
    }
  }
}
