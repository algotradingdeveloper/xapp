import { z } from "zod";

// ──────────────────────────────────────────────
// Common primitives
// ──────────────────────────────────────────────

export const uuidSchema = z.string().uuid();

export const emailSchema = z.string().email().max(255);

export const passwordSchema = z
  .string()
  .min(12)
  .max(128)
  .regex(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?])/,
    "Password must contain at least one uppercase letter, one lowercase letter, one digit, and one special character",
  );

export const displayNameSchema = z.string().min(1).max(255);

export const slugSchema = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/, "Must be a valid URL-safe slug");

export const searchSchema = z.string().max(255).optional();

export const timestampSchema = z.string().datetime();

// ──────────────────────────────────────────────
// Status enums
// ──────────────────────────────────────────────

export const userStatusSchema = z.enum(["active", "inactive", "suspended"]);
export const organizationStatusSchema = z.enum(["active", "suspended", "archived"]);
export const organizationPlanSchema = z.enum(["free", "starter", "professional", "enterprise"]);
export const deviceTypeSchema = z.enum(["desktop", "mobile", "tablet", "server", "iot", "other"]);
export const teamRoleSchema = z.enum(["lead", "member"]);
export const apiKeyStatusSchema = z.enum(["active", "revoked", "expired"]);
export const sortOrderSchema = z.enum(["asc", "desc"]).default("desc");

// ──────────────────────────────────────────────
// Pagination query
// ──────────────────────────────────────────────

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.string().optional(),
  sortOrder: sortOrderSchema,
});

// ──────────────────────────────────────────────
// Error response
// ──────────────────────────────────────────────

export const errorResponseSchema = z.object({
  error: z.string(),
  message: z.string(),
  statusCode: z.number().int(),
  details: z
    .array(
      z.object({
        field: z.string(),
        message: z.string(),
      }),
    )
    .optional(),
  requestId: z.string().optional(),
});

// ──────────────────────────────────────────────
// Metadata
// ──────────────────────────────────────────────

export const metadataSchema = z.record(z.string(), z.string()).optional();
