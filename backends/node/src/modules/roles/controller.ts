import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { authenticate } from "../../core/auth.js";
import { ValidationError } from "../../core/errors.js";
import { parsePagination } from "../../core/pagination.js";
import { RoleService } from "./service.js";
import {
  createRoleSchema,
  updateRoleSchema,
  listRolesQuerySchema,
  roleIdParamSchema,
  assignPermissionSchema,
  rolePermissionParamSchema,
  listPermissionsQuerySchema,
} from "./schema.js";

export function registerRoleRoutes(
  fastify: FastifyInstance,
  service: RoleService,
): void {
  const prefix = "/api/v1/roles";

  // GET /roles
  fastify.get(prefix, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await authenticate(request);
    const queryParsed = listRolesQuerySchema.safeParse(request.query);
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

  // POST /roles
  fastify.post(prefix, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await authenticate(request);
    const parsed = createRoleSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })));
    }

    const result = await service.create(parsed.data, user);
    return reply.status(201).send(result);
  });

  // GET /roles/:id
  fastify.get(`${prefix}/:id`, async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request);
    const paramsParsed = roleIdParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    const result = await service.findById(paramsParsed.data.id);
    return reply.send(result);
  });

  // PUT /roles/:id
  fastify.put(`${prefix}/:id`, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await authenticate(request);
    const paramsParsed = roleIdParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    const bodyParsed = updateRoleSchema.safeParse(request.body);
    if (!bodyParsed.success) {
      throw new ValidationError("Validation failed", bodyParsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })));
    }

    const result = await service.update(paramsParsed.data.id, bodyParsed.data, user);
    return reply.send(result);
  });

  // DELETE /roles/:id
  fastify.delete(`${prefix}/:id`, async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request);
    const paramsParsed = roleIdParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    await service.delete(paramsParsed.data.id);
    return reply.status(204).send();
  });

  // GET /roles/:id/permissions
  fastify.get(`${prefix}/:id/permissions`, async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request);
    const paramsParsed = roleIdParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    const data = await service.getRolePermissions(paramsParsed.data.id);
    return reply.send({ data });
  });

  // POST /roles/:id/permissions
  fastify.post(`${prefix}/:id/permissions`, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await authenticate(request);
    const paramsParsed = roleIdParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    const bodyParsed = assignPermissionSchema.safeParse(request.body);
    if (!bodyParsed.success) {
      throw new ValidationError("Validation failed", bodyParsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })));
    }

    const result = await service.assignPermission(paramsParsed.data.id, bodyParsed.data, user);
    return reply.status(201).send(result);
  });

  // DELETE /roles/:id/permissions/:permissionId
  fastify.delete(`${prefix}/:id/permissions/:permissionId`, async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request);
    const paramsParsed = rolePermissionParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    await service.removePermission(paramsParsed.data.id, paramsParsed.data.permissionId);
    return reply.status(204).send();
  });

  // GET /permissions
  fastify.get("/api/v1/permissions", async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request);
    const queryParsed = listPermissionsQuerySchema.safeParse(request.query);
    if (!queryParsed.success) {
      throw new ValidationError("Invalid query parameters", queryParsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })));
    }

    const params = parsePagination(queryParsed.data);
    const result = await service.listPermissions(queryParsed.data, params);
    return reply.send(result);
  });
}
