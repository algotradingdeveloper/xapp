import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { authenticate } from "../../core/auth.js";
import { ValidationError } from "../../core/errors.js";
import { parsePagination } from "../../core/pagination.js";
import { TeamService } from "./service.js";
import {
  createTeamSchema,
  updateTeamSchema,
  listTeamsQuerySchema,
  teamIdParamSchema,
  addTeamMemberSchema,
  listTeamMembersQuerySchema,
  teamMemberParamSchema,
} from "./schema.js";

export function registerTeamRoutes(
  fastify: FastifyInstance,
  service: TeamService,
): void {
  const prefix = "/api/v1/teams";

  // GET /teams
  fastify.get(prefix, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await authenticate(request);
    const queryParsed = listTeamsQuerySchema.safeParse(request.query);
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

  // POST /teams
  fastify.post(prefix, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await authenticate(request);
    const parsed = createTeamSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })));
    }

    const result = await service.create(parsed.data, user);
    return reply.status(201).send(result);
  });

  // GET /teams/:id
  fastify.get(`${prefix}/:id`, async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request);
    const paramsParsed = teamIdParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    const result = await service.findById(paramsParsed.data.id);
    return reply.send(result);
  });

  // PUT /teams/:id
  fastify.put(`${prefix}/:id`, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await authenticate(request);
    const paramsParsed = teamIdParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    const bodyParsed = updateTeamSchema.safeParse(request.body);
    if (!bodyParsed.success) {
      throw new ValidationError("Validation failed", bodyParsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })));
    }

    const result = await service.update(paramsParsed.data.id, bodyParsed.data, user);
    return reply.send(result);
  });

  // DELETE /teams/:id
  fastify.delete(`${prefix}/:id`, async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request);
    const paramsParsed = teamIdParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    await service.delete(paramsParsed.data.id);
    return reply.status(204).send();
  });

  // GET /teams/:id/members
  fastify.get(`${prefix}/:id/members`, async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request);
    const paramsParsed = teamIdParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    const queryParsed = listTeamMembersQuerySchema.safeParse(request.query);
    if (!queryParsed.success) {
      throw new ValidationError("Invalid query parameters");
    }

    const params = parsePagination(queryParsed.data);
    const result = await service.listMembers(
      paramsParsed.data.id,
      params,
      queryParsed.data.role,
    );
    return reply.send(result);
  });

  // POST /teams/:id/members
  fastify.post(`${prefix}/:id/members`, async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request);
    const paramsParsed = teamIdParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    const bodyParsed = addTeamMemberSchema.safeParse(request.body);
    if (!bodyParsed.success) {
      throw new ValidationError("Validation failed", bodyParsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })));
    }

    const result = await service.addMember(paramsParsed.data.id, bodyParsed.data);
    return reply.status(201).send(result);
  });

  // DELETE /teams/:id/members/:userId
  fastify.delete(`${prefix}/:id/members/:userId`, async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request);
    const paramsParsed = teamMemberParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    await service.removeMember(paramsParsed.data.id, paramsParsed.data.userId);
    return reply.status(204).send();
  });
}
