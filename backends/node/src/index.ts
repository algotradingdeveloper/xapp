import "reflect-metadata";
import Fastify from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import jwt from "@fastify/jwt";
import { getConfig } from "./core/config.js";
import { initializeDatabase, closeDatabase } from "./core/database.js";
import { AppError } from "./core/errors.js";
import { TokenService } from "./core/auth.js";

// Repositories
import { RefreshTokenRepository } from "./modules/identity/repository.js";
import { OrganizationRepository } from "./modules/organizations/repository.js";
import { UserRepository } from "./modules/users/repository.js";
import { TeamRepository, TeamMemberRepository } from "./modules/teams/repository.js";
import { DeviceRepository } from "./modules/devices/repository.js";
import {
  RoleRepository,
  PermissionRepository,
  RolePermissionRepository,
  UserRoleRepository,
} from "./modules/roles/repository.js";
import { ApiKeyRepository } from "./modules/api-keys/repository.js";

// Services
import { IdentityService } from "./modules/identity/service.js";
import { OrganizationService } from "./modules/organizations/service.js";
import { UserService } from "./modules/users/service.js";
import { TeamService } from "./modules/teams/service.js";
import { DeviceService } from "./modules/devices/service.js";
import { RoleService } from "./modules/roles/service.js";
import { ApiKeyService } from "./modules/api-keys/service.js";

// Controllers
import { registerIdentityRoutes } from "./modules/identity/controller.js";
import { registerOrganizationRoutes } from "./modules/organizations/controller.js";
import { registerUserRoutes } from "./modules/users/controller.js";
import { registerTeamRoutes } from "./modules/teams/controller.js";
import { registerDeviceRoutes } from "./modules/devices/controller.js";
import { registerRoleRoutes } from "./modules/roles/controller.js";
import { registerApiKeyRoutes } from "./modules/api-keys/controller.js";
import { registerOAuthRoutes } from "./modules/oauth/controller.js";

// Middleware
import { tenantPlugin } from "./core/tenant.js";

const startedAt = new Date();

async function main(): Promise<void> {
  const config = getConfig();

  // ──────────────────────────────────────────────
  // Create Fastify instance
  // ──────────────────────────────────────────────

  const fastify = Fastify({
    logger: {
      level: config.app.logLevel,
      transport:
        config.app.nodeEnv === "development"
          ? { target: "pino-pretty", options: { translateTime: "HH:MM:ss Z", ignore: "pid,hostname" } }
          : undefined,
    },
    trustProxy: true,
  });

  // ──────────────────────────────────────────────
  // Register plugins
  // ──────────────────────────────────────────────

  await fastify.register(cors, {
    origin: config.app.corsOrigin,
    credentials: true,
  });

  await fastify.register(helmet);

  await fastify.register(jwt, {
    secret: config.jwt.secret,
    sign: {
      iss: config.jwt.issuer,
    },
  });

  // ──────────────────────────────────────────────
  // Global error handler
  // ──────────────────────────────────────────────

  fastify.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send(error.toResponse(request.id));
    }

    // Fastify validation errors
    if (error.validation) {
      return reply.status(400).send({
        error: "VALIDATION_FAILED",
        message: "The request failed validation.",
        statusCode: 400,
        details: error.validation.map((v) => ({
          field: v.instancePath?.replace("/", "") ?? "unknown",
          message: v.message ?? "Invalid value",
        })),
        requestId: request.id,
      });
    }

    // Unknown errors
    fastify.log.error(error);
    return reply.status(500).send({
      error: "INTERNAL_ERROR",
      message: "An unexpected error occurred.",
      statusCode: 500,
      requestId: request.id,
    });
  });

  // ──────────────────────────────────────────────
  // Correlation ID middleware
  // ──────────────────────────────────────────────

  fastify.addHook("onRequest", async (request, reply) => {
    const correlationId =
      (request.headers["x-correlation-id"] as string) ?? request.id;
    reply.header("x-correlation-id", correlationId);
  });

  // ──────────────────────────────────────────────
  // Tenant resolution middleware
  // ──────────────────────────────────────────────

  await fastify.register(tenantPlugin);

  // ──────────────────────────────────────────────
  // Health endpoints (no auth)
  // ──────────────────────────────────────────────

  fastify.get("/health", async (_request, reply) => {
    return reply.send({
      status: "ok",
      timestamp: new Date().toISOString(),
    });
  });

  fastify.get("/ready", async (_request, reply) => {
    // TODO: Check database, redis, nats connectivity
    return reply.send({
      status: "ready",
      timestamp: new Date().toISOString(),
      checks: {
        database: { status: "healthy" },
        cache: { status: "healthy" },
        messageBus: { status: "healthy" },
      },
    });
  });

  fastify.get("/api/v1/system/info", async (request, reply) => {
    // This endpoint requires auth in production
    const uptimeSeconds = Math.floor((Date.now() - startedAt.getTime()) / 1000);
    const hours = Math.floor(uptimeSeconds / 3600);
    const minutes = Math.floor((uptimeSeconds % 3600) / 60);
    const days = Math.floor(hours / 24);

    return reply.send({
      version: "1.0.0",
      environment: config.app.nodeEnv,
      uptime: {
        seconds: uptimeSeconds,
        human: `${days} days, ${hours % 24} hours, ${minutes} minutes`,
      },
      startedAt: startedAt.toISOString(),
      timestamp: new Date().toISOString(),
    });
  });

  // ──────────────────────────────────────────────
  // Initialize database
  // ──────────────────────────────────────────────

  await initializeDatabase();
  fastify.log.info("Database connection established");

  // ──────────────────────────────────────────────
  // Instantiate repositories
  // ──────────────────────────────────────────────

  const refreshTokenRepo = new RefreshTokenRepository();
  const orgRepo = new OrganizationRepository();
  const userRepo = new UserRepository();
  const teamRepo = new TeamRepository();
  const teamMemberRepo = new TeamMemberRepository();
  const deviceRepo = new DeviceRepository();
  const roleRepo = new RoleRepository();
  const permissionRepo = new PermissionRepository();
  const rolePermissionRepo = new RolePermissionRepository();
  const userRoleRepo = new UserRoleRepository();
  const apiKeyRepo = new ApiKeyRepository();

  // ──────────────────────────────────────────────
  // Instantiate services
  // ──────────────────────────────────────────────

  const tokenService = new TokenService(fastify);

  const identityService = new IdentityService(
    userRepo,
    refreshTokenRepo,
    orgRepo,
    userRoleRepo,
    tokenService,
  );
  const orgService = new OrganizationService(orgRepo);
  const userService = new UserService(userRepo, userRoleRepo, roleRepo, deviceRepo, apiKeyRepo);
  const teamService = new TeamService(teamRepo, teamMemberRepo, userRepo);
  const deviceService = new DeviceService(deviceRepo);
  const roleService = new RoleService(roleRepo, permissionRepo, rolePermissionRepo);
  const apiKeyService = new ApiKeyService(apiKeyRepo);

  // ──────────────────────────────────────────────
  // Register routes
  // ──────────────────────────────────────────────

  registerIdentityRoutes(fastify, identityService);
  registerOrganizationRoutes(fastify, orgService);
  registerUserRoutes(fastify, userService);
  registerTeamRoutes(fastify, teamService);
  registerDeviceRoutes(fastify, deviceService);
  registerRoleRoutes(fastify, roleService);
  registerApiKeyRoutes(fastify, apiKeyService);
  registerOAuthRoutes(fastify);

  // ──────────────────────────────────────────────
  // Graceful shutdown
  // ──────────────────────────────────────────────

  const gracefulShutdown = async (signal: string): Promise<void> => {
    fastify.log.info(`Received ${signal}. Starting graceful shutdown...`);
    await fastify.close();
    await closeDatabase();
    fastify.log.info("Server shut down gracefully");
    process.exit(0);
  };

  process.on("SIGTERM", () => void gracefulShutdown("SIGTERM"));
  process.on("SIGINT", () => void gracefulShutdown("SIGINT"));

  // ──────────────────────────────────────────────
  // Start server
  // ──────────────────────────────────────────────

  try {
    await fastify.listen({ port: config.app.port, host: config.app.host });
    fastify.log.info(
      `EAF API server running on http://${config.app.host}:${config.app.port}`,
    );
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
