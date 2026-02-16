import bcrypt from "bcryptjs";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { getConfig } from "./config.js";
import { UnauthorizedError } from "./errors.js";

// ──────────────────────────────────────────────
// Password hashing
// ──────────────────────────────────────────────

export async function hashPassword(password: string): Promise<string> {
  const config = getConfig();
  return bcrypt.hash(password, config.security.bcryptRounds);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// ──────────────────────────────────────────────
// JWT token payloads
// ──────────────────────────────────────────────

export interface AccessTokenPayload {
  sub: string;
  email: string;
  organizationId: string;
  roles: string[];
  type: "access";
}

export interface RefreshTokenPayload {
  sub: string;
  tokenId: string;
  type: "refresh";
}

// ──────────────────────────────────────────────
// Token service
// ──────────────────────────────────────────────

export class TokenService {
  constructor(private readonly fastify: FastifyInstance) {}

  async generateAccessToken(payload: Omit<AccessTokenPayload, "type">): Promise<string> {
    const config = getConfig();
    return this.fastify.jwt.sign(
      { ...payload, type: "access" as const },
      { expiresIn: config.jwt.accessTokenExpiresIn },
    );
  }

  async generateRefreshToken(payload: Omit<RefreshTokenPayload, "type">): Promise<string> {
    const config = getConfig();
    return this.fastify.jwt.sign(
      { ...payload, type: "refresh" as const },
      { expiresIn: config.jwt.refreshTokenExpiresIn },
    );
  }

  async verifyToken<T extends AccessTokenPayload | RefreshTokenPayload>(
    token: string,
  ): Promise<T> {
    try {
      return this.fastify.jwt.verify<T>(token);
    } catch {
      throw new UnauthorizedError("Invalid or expired token");
    }
  }

  async generateTokenPair(
    user: { id: string; email: string; organizationId: string; roles: string[] },
    tokenId: string,
  ): Promise<{ accessToken: string; refreshToken: string; expiresIn: number }> {
    const config = getConfig();
    const [accessToken, refreshToken] = await Promise.all([
      this.generateAccessToken({
        sub: user.id,
        email: user.email,
        organizationId: user.organizationId,
        roles: user.roles,
      }),
      this.generateRefreshToken({
        sub: user.id,
        tokenId,
      }),
    ]);

    return {
      accessToken,
      refreshToken,
      expiresIn: config.jwt.accessTokenExpiresIn,
    };
  }
}

// ──────────────────────────────────────────────
// Request authentication helpers
// ──────────────────────────────────────────────

export interface AuthenticatedUser {
  id: string;
  email: string;
  organizationId: string;
  roles: string[];
}

export async function authenticate(request: FastifyRequest): Promise<AuthenticatedUser> {
  try {
    await request.jwtVerify();
  } catch {
    throw new UnauthorizedError("Authentication required");
  }

  const payload = request.user as AccessTokenPayload;
  if (payload.type !== "access") {
    throw new UnauthorizedError("Invalid token type");
  }

  return {
    id: payload.sub,
    email: payload.email,
    organizationId: payload.organizationId,
    roles: payload.roles,
  };
}

export function requireRoles(...requiredRoles: string[]) {
  return async (request: FastifyRequest): Promise<AuthenticatedUser> => {
    const user = await authenticate(request);
    const hasRole = requiredRoles.some((role) => user.roles.includes(role));
    if (!hasRole) {
      throw new UnauthorizedError("Insufficient permissions");
    }
    return user;
  };
}
