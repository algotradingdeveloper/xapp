import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { authenticate } from "../../core/auth.js";
import { ValidationError } from "../../core/errors.js";
import { parsePagination } from "../../core/pagination.js";
import { OrganizationService } from "./service.js";
import {
  createOrganizationSchema,
  updateOrganizationSchema,
  patchOrganizationSchema,
  listOrganizationsQuerySchema,
  organizationIdParamSchema,
  organizationSlugParamSchema,
} from "./schema.js";

export function registerOrganizationRoutes(
  fastify: FastifyInstance,
  service: OrganizationService,
): void {
  const prefix = "/api/v1/organizations";

  // GET /organizations
  fastify.get(prefix, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await authenticate(request);
    const queryParsed = listOrganizationsQuerySchema.safeParse(request.query);
    if (!queryParsed.success) {
      throw new ValidationError("Invalid query parameters", queryParsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })));
    }

    const params = parsePagination(queryParsed.data);
    const result = await service.findAll(queryParsed.data, params, user);
    return reply.send(result);
  });

  // POST /organizations
  fastify.post(prefix, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await authenticate(request);
    const parsed = createOrganizationSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })));
    }

    const result = await service.create(parsed.data, user);
    return reply.status(201).send(result);
  });

  // GET /organizations/by-slug/:slug
  fastify.get(`${prefix}/by-slug/:slug`, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await authenticate(request);
    const paramsParsed = organizationSlugParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    const result = await service.findBySlug(paramsParsed.data.slug, user);
    return reply.send(result);
  });

  // GET /organizations/:id
  fastify.get(`${prefix}/:id`, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await authenticate(request);
    const paramsParsed = organizationIdParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    const result = await service.findById(paramsParsed.data.id, user);
    return reply.send(result);
  });

  // PUT /organizations/:id
  fastify.put(`${prefix}/:id`, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await authenticate(request);
    const paramsParsed = organizationIdParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    const bodyParsed = updateOrganizationSchema.safeParse(request.body);
    if (!bodyParsed.success) {
      throw new ValidationError("Validation failed", bodyParsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })));
    }

    const result = await service.update(paramsParsed.data.id, bodyParsed.data, user);
    return reply.send(result);
  });

  // PATCH /organizations/:id
  fastify.patch(`${prefix}/:id`, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await authenticate(request);
    const paramsParsed = organizationIdParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    const bodyParsed = patchOrganizationSchema.safeParse(request.body);
    if (!bodyParsed.success) {
      throw new ValidationError("Validation failed", bodyParsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })));
    }

    const result = await service.patch(paramsParsed.data.id, bodyParsed.data, user);
    return reply.send(result);
  });

  // DELETE /organizations/:id
  fastify.delete(`${prefix}/:id`, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await authenticate(request);
    const paramsParsed = organizationIdParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    await service.delete(paramsParsed.data.id, user);
    return reply.status(204).send();
  });
}
