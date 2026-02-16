import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { getConfig } from "../../core/config.js";

export function registerOAuthRoutes(fastify: FastifyInstance): void {
  const prefix = "/api/v1/oauth";

  // GET /api/v1/oauth/authorize
  fastify.get(`${prefix}/authorize`, async (_request: FastifyRequest, reply: FastifyReply) => {
    return reply.status(501).send({ error: "not_implemented" });
  });

  // POST /api/v1/oauth/token
  fastify.post(`${prefix}/token`, async (_request: FastifyRequest, reply: FastifyReply) => {
    return reply.status(501).send({ error: "not_implemented" });
  });

  // POST /api/v1/oauth/revoke
  fastify.post(`${prefix}/revoke`, async (_request: FastifyRequest, reply: FastifyReply) => {
    return reply.status(200).send();
  });

  // GET /.well-known/openid-configuration
  fastify.get("/.well-known/openid-configuration", async (request: FastifyRequest, reply: FastifyReply) => {
    const config = getConfig();
    const protocol = request.protocol ?? "https";
    const host = request.headers.host ?? `localhost:${config.app.port}`;
    const baseUrl = `${protocol}://${host}`;

    return reply.send({
      issuer: config.jwt.issuer,
      authorization_endpoint: `${baseUrl}${prefix}/authorize`,
      token_endpoint: `${baseUrl}${prefix}/token`,
      revocation_endpoint: `${baseUrl}${prefix}/revoke`,
      jwks_uri: `${baseUrl}/.well-known/jwks.json`,
      response_types_supported: ["code"],
      subject_types_supported: ["public"],
      id_token_signing_alg_values_supported: ["RS256"],
      scopes_supported: ["openid", "profile", "email"],
      token_endpoint_auth_methods_supported: ["client_secret_basic", "client_secret_post"],
      grant_types_supported: ["authorization_code", "refresh_token"],
    });
  });

  // GET /.well-known/jwks.json
  fastify.get("/.well-known/jwks.json", async (_request: FastifyRequest, reply: FastifyReply) => {
    return reply.send({ keys: [] });
  });
}
