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

  // POST /auth/mfa/setup (stub)
  fastify.post(`${prefix}/mfa/setup`, async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request);
    // TODO: Implement TOTP setup
    return reply.send({
      secret: "PLACEHOLDER",
      provisioningUri: "otpauth://totp/EAF:user@example.com?secret=PLACEHOLDER&issuer=EAF",
      qrCode: "data:image/png;base64,...",
      recoveryCodes: [],
    });
  });

  // POST /auth/mfa/verify (stub)
  fastify.post(`${prefix}/mfa/verify`, async (request: FastifyRequest, reply: FastifyReply) => {
    const parsed = mfaVerifySchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })));
    }

    // TODO: Implement MFA verification
    return reply.send({ mfaEnabled: true, message: "MFA has been successfully enabled." });
  });

  // POST /auth/mfa/disable (stub)
  fastify.post(`${prefix}/mfa/disable`, async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request);
    // TODO: Implement MFA disable
    return reply.send({ mfaEnabled: false, message: "MFA has been disabled." });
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
