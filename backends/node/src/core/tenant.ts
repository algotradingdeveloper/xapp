import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import type { AccessTokenPayload } from "./auth.js";

// ──────────────────────────────────────────────
// Fastify type augmentation
// ──────────────────────────────────────────────

declare module "fastify" {
  interface FastifyRequest {
    tenantId: string | null;
  }
}

// ──────────────────────────────────────────────
// Tenant resolution strategies
// ──────────────────────────────────────────────

/**
 * Extracts tenant ID from the JWT `organizationId` (org_id) claim.
 */
function resolveFromJwt(request: FastifyRequest): string | null {
  try {
    const payload = request.user as AccessTokenPayload | undefined;
    if (payload?.organizationId) {
      return payload.organizationId;
    }
  } catch {
    // JWT not yet verified or not present - fall through
  }
  return null;
}

/**
 * Extracts tenant ID from the `X-Tenant-Id` header.
 */
function resolveFromHeader(request: FastifyRequest): string | null {
  const header = request.headers["x-tenant-id"];
  if (typeof header === "string" && header.length > 0) {
    return header;
  }
  return null;
}

/**
 * Extracts tenant ID from the subdomain of the Host header.
 * For example, `acme.example.com` resolves to `acme`.
 * Skips common non-tenant subdomains like `www`, `api`, and `localhost`.
 */
function resolveFromSubdomain(request: FastifyRequest): string | null {
  const host = request.headers.host;
  if (!host) {
    return null;
  }

  // Remove port if present
  const hostname = host.split(":")[0];

  const parts = hostname.split(".");

  // Need at least 3 parts for a subdomain (e.g., acme.example.com)
  if (parts.length < 3) {
    return null;
  }

  const subdomain = parts[0];

  // Skip common non-tenant subdomains
  const ignoredSubdomains = new Set(["www", "api", "app", "localhost", "mail", "admin"]);
  if (ignoredSubdomains.has(subdomain)) {
    return null;
  }

  return subdomain;
}

// ──────────────────────────────────────────────
// Tenant middleware plugin
// ──────────────────────────────────────────────

/**
 * Fastify plugin that resolves the current tenant and sets `request.tenantId`.
 *
 * Resolution order:
 * 1. JWT `organizationId` claim
 * 2. `X-Tenant-Id` header
 * 3. Subdomain extraction from Host header
 *
 * If no tenant can be resolved, `request.tenantId` is set to `null`.
 */
export async function tenantPlugin(fastify: FastifyInstance): Promise<void> {
  // Decorate the request with a tenantId property
  fastify.decorateRequest("tenantId", null);

  fastify.addHook("onRequest", async (request: FastifyRequest, _reply: FastifyReply) => {
    // Try JWT claim first
    const fromJwt = resolveFromJwt(request);
    if (fromJwt) {
      request.tenantId = fromJwt;
      return;
    }

    // Fall back to X-Tenant-Id header
    const fromHeader = resolveFromHeader(request);
    if (fromHeader) {
      request.tenantId = fromHeader;
      return;
    }

    // Fall back to subdomain
    const fromSubdomain = resolveFromSubdomain(request);
    if (fromSubdomain) {
      request.tenantId = fromSubdomain;
      return;
    }

    // No tenant resolved
    request.tenantId = null;
  });
}
