import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { authenticate } from "../../core/auth.js";
import { ValidationError } from "../../core/errors.js";
import { parsePagination } from "../../core/pagination.js";
import { UserService } from "./service.js";
import {
  createUserSchema,
  updateUserSchema,
  patchUserSchema,
  listUsersQuerySchema,
  userIdParamSchema,
  assignRoleSchema,
  deactivateUserSchema,
} from "./schema.js";
import { paginationQuerySchema } from "../../shared/schemas.js";
import { z } from "zod";

export function registerUserRoutes(
  fastify: FastifyInstance,
  service: UserService,
): void {
  const prefix = "/api/v1/users";

  // GET /users
  fastify.get(prefix, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await authenticate(request);
    const queryParsed = listUsersQuerySchema.safeParse(request.query);
    if (!queryParsed.success) {
      throw new ValidationError("Invalid query parameters", queryParsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })));
    }

    const params = parsePagination(queryParsed.data);
    const result = await service.findAll(user, queryParsed.data, params);
    return reply.send(result);
  });

  // POST /users
  fastify.post(prefix, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await authenticate(request);
    const parsed = createUserSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })));
    }

    const result = await service.create(parsed.data, user);
    return reply.status(201).send(result);
  });

  // GET /users/:id
  fastify.get(`${prefix}/:id`, async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request);
    const paramsParsed = userIdParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    const result = await service.findById(paramsParsed.data.id);
    return reply.send(result);
  });

  // PUT /users/:id
  fastify.put(`${prefix}/:id`, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await authenticate(request);
    const paramsParsed = userIdParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    const bodyParsed = updateUserSchema.safeParse(request.body);
    if (!bodyParsed.success) {
      throw new ValidationError("Validation failed", bodyParsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })));
    }

    const result = await service.update(paramsParsed.data.id, bodyParsed.data, user);
    return reply.send(result);
  });

  // PATCH /users/:id
  fastify.patch(`${prefix}/:id`, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await authenticate(request);
    const paramsParsed = userIdParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    const bodyParsed = patchUserSchema.safeParse(request.body);
    if (!bodyParsed.success) {
      throw new ValidationError("Validation failed", bodyParsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })));
    }

    const result = await service.patch(paramsParsed.data.id, bodyParsed.data, user);
    return reply.send(result);
  });

  // DELETE /users/:id
  fastify.delete(`${prefix}/:id`, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await authenticate(request);
    const paramsParsed = userIdParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    await service.delete(paramsParsed.data.id, user);
    return reply.status(204).send();
  });

  // POST /users/:id/activate
  fastify.post(`${prefix}/:id/activate`, async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request);
    const paramsParsed = userIdParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    const result = await service.activate(paramsParsed.data.id);
    return reply.send(result);
  });

  // POST /users/:id/deactivate
  fastify.post(`${prefix}/:id/deactivate`, async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request);
    const paramsParsed = userIdParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    const bodyParsed = deactivateUserSchema.safeParse(request.body);
    const reason = bodyParsed.success ? bodyParsed.data?.reason : undefined;

    const result = await service.deactivate(paramsParsed.data.id, reason);
    return reply.send(result);
  });

  // GET /users/:id/roles
  fastify.get(`${prefix}/:id/roles`, async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request);
    const paramsParsed = userIdParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    const data = await service.getUserRoles(paramsParsed.data.id);
    return reply.send({ data });
  });

  // POST /users/:id/roles
  fastify.post(`${prefix}/:id/roles`, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await authenticate(request);
    const paramsParsed = userIdParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    const bodyParsed = assignRoleSchema.safeParse(request.body);
    if (!bodyParsed.success) {
      throw new ValidationError("Validation failed", bodyParsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })));
    }

    const result = await service.assignRole(paramsParsed.data.id, bodyParsed.data, user);
    return reply.status(201).send(result);
  });

  // DELETE /users/:id/roles/:roleId
  fastify.delete(`${prefix}/:id/roles/:roleId`, async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request);
    const paramsParsed = z.object({
      id: z.string().uuid(),
      roleId: z.string().uuid(),
    }).safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    await service.removeRole(paramsParsed.data.id, paramsParsed.data.roleId);
    return reply.status(204).send();
  });

  // GET /users/:id/devices
  fastify.get(`${prefix}/:id/devices`, async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request);
    const paramsParsed = userIdParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    const queryParsed = paginationQuerySchema.safeParse(request.query);
    if (!queryParsed.success) {
      throw new ValidationError("Invalid query parameters", queryParsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })));
    }

    const params = parsePagination(queryParsed.data);
    const result = await service.getUserDevices(paramsParsed.data.id, params);
    return reply.send(result);
  });

  // GET /users/:id/api-keys
  fastify.get(`${prefix}/:id/api-keys`, async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request);
    const paramsParsed = userIdParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    const queryParsed = paginationQuerySchema.safeParse(request.query);
    if (!queryParsed.success) {
      throw new ValidationError("Invalid query parameters", queryParsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })));
    }

    const params = parsePagination(queryParsed.data);
    const result = await service.getUserApiKeys(paramsParsed.data.id, params);
    return reply.send(result);
  });
}
