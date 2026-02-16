import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { authenticate } from "../../core/auth.js";
import { ValidationError } from "../../core/errors.js";
import { parsePagination } from "../../core/pagination.js";
import { DeviceService } from "./service.js";
import {
  registerDeviceSchema,
  updateDeviceSchema,
  listDevicesQuerySchema,
  deviceIdParamSchema,
  trustDeviceSchema,
  revokeDeviceTrustSchema,
} from "./schema.js";

export function registerDeviceRoutes(
  fastify: FastifyInstance,
  service: DeviceService,
): void {
  const prefix = "/api/v1/devices";

  // GET /devices
  fastify.get(prefix, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await authenticate(request);
    const queryParsed = listDevicesQuerySchema.safeParse(request.query);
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

  // POST /devices
  fastify.post(prefix, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await authenticate(request);
    const parsed = registerDeviceSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })));
    }

    const result = await service.register(parsed.data, user, request.ip);
    return reply.status(201).send(result);
  });

  // GET /devices/:id
  fastify.get(`${prefix}/:id`, async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request);
    const paramsParsed = deviceIdParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    const result = await service.findById(paramsParsed.data.id);
    return reply.send(result);
  });

  // PUT /devices/:id
  fastify.put(`${prefix}/:id`, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await authenticate(request);
    const paramsParsed = deviceIdParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    const bodyParsed = updateDeviceSchema.safeParse(request.body);
    if (!bodyParsed.success) {
      throw new ValidationError("Validation failed", bodyParsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })));
    }

    const result = await service.update(paramsParsed.data.id, bodyParsed.data, user);
    return reply.send(result);
  });

  // DELETE /devices/:id
  fastify.delete(`${prefix}/:id`, async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request);
    const paramsParsed = deviceIdParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    await service.delete(paramsParsed.data.id);
    return reply.status(204).send();
  });

  // POST /devices/:id/trust
  fastify.post(`${prefix}/:id/trust`, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await authenticate(request);
    const paramsParsed = deviceIdParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    const bodyParsed = trustDeviceSchema.safeParse(request.body ?? {});
    const result = await service.trustDevice(
      paramsParsed.data.id,
      bodyParsed.success ? bodyParsed.data : undefined,
      user,
    );
    return reply.send(result);
  });

  // POST /devices/:id/revoke
  fastify.post(`${prefix}/:id/revoke`, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await authenticate(request);
    const paramsParsed = deviceIdParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid path parameters");
    }

    const bodyParsed = revokeDeviceTrustSchema.safeParse(request.body ?? {});
    const result = await service.revokeDeviceTrust(
      paramsParsed.data.id,
      bodyParsed.success ? bodyParsed.data : undefined,
      user,
    );
    return reply.send(result);
  });
}
