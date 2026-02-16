import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { authenticate } from "../../core/auth.js";
import { ValidationError } from "../../core/errors.js";
import { IdentityService } from "./service.js";
import {
  registerSchema,
  loginSchema,
  logoutSchema,
  refreshTokenSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  mfaVerifySchema,
  mfaDisableSchema,
  updateProfileSchema,
} from "./schema.js";

export function registerIdentityRoutes(
  fastify: FastifyInstance,
  service: IdentityService,
): void {
  const prefix = "/api/v1/auth";

  // POST /auth/register
  fastify.post(`${prefix}/register`, async (request: FastifyRequest, reply: FastifyReply) => {
    const parsed = registerSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })));
    }

    const result = await service.register(parsed.data);
    return reply.status(201).send(result);
  });

  // POST /auth/login
  fastify.post(`${prefix}/login`, async (request: FastifyRequest, reply: FastifyReply) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })));
    }

    const result = await service.login(parsed.data);
    return reply.send(result);
  });

  // POST /auth/logout
  fastify.post(`${prefix}/logout`, async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request);
    const parsed = logoutSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })));
    }

    await service.logout(parsed.data.refreshToken);
    return reply.status(204).send();
  });

  // POST /auth/refresh
  fastify.post(`${prefix}/refresh`, async (request: FastifyRequest, reply: FastifyReply) => {
    const parsed = refreshTokenSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })));
    }

    const result = await service.refreshTokens(parsed.data.refreshToken);
    return reply.send(result);
  });

  // POST /auth/change-password
  fastify.post(`${prefix}/change-password`, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await authenticate(request);
    const parsed = changePasswordSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })));
    }

    await service.changePassword(user.id, parsed.data);
    return reply.send({ message: "Password changed successfully." });
  });

  // POST /auth/forgot-password
  fastify.post(`${prefix}/forgot-password`, async (request: FastifyRequest, reply: FastifyReply) => {
    const parsed = forgotPasswordSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })));
    }

    const result = await service.forgotPassword(parsed.data.email);
    return reply.send(result);
  });

  // POST /auth/reset-password
  fastify.post(`${prefix}/reset-password`, async (request: FastifyRequest, reply: FastifyReply) => {
    const parsed = resetPasswordSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })));
    }

    const result = await service.resetPassword(parsed.data.token, parsed.data.newPassword);
    return reply.send(result);
  });

  // POST /auth/mfa/setup
  fastify.post(`${prefix}/mfa/setup`, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await authenticate(request);
    const result = await service.setupMfa(user.id);
    return reply.send(result);
  });

  // POST /auth/mfa/verify
  fastify.post(`${prefix}/mfa/verify`, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await authenticate(request);
    const parsed = mfaVerifySchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })));
    }

    const result = await service.verifyMfaSetup(user.id, parsed.data.code);
    return reply.send(result);
  });

  // POST /auth/mfa/disable
  fastify.post(`${prefix}/mfa/disable`, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await authenticate(request);
    const parsed = mfaDisableSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })));
    }

    const result = await service.disableMfa(user.id, parsed.data.code);
    return reply.send(result);
  });

  // GET /auth/me
  fastify.get(`${prefix}/me`, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await authenticate(request);
    const profile = await service.getProfile(user.id);
    return reply.send(profile);
  });

  // PUT /auth/me
  fastify.put(`${prefix}/me`, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await authenticate(request);
    const parsed = updateProfileSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })));
    }

    const result = await service.updateProfile(user.id, parsed.data);
    return reply.send(result);
  });
}
