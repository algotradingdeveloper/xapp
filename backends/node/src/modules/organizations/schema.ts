import { z } from "zod";
import {
  uuidSchema,
  slugSchema,
  searchSchema,
  organizationStatusSchema,
  organizationPlanSchema,
  paginationQuerySchema,
  sortOrderSchema,
} from "../../shared/schemas.js";

const settingsSchema = z
  .object({
    defaultRole: z.string().optional(),
    mfaRequired: z.boolean().optional(),
    sessionTimeoutMinutes: z.number().int().positive().optional(),
    allowedDomains: z.array(z.string()).optional(),
  })
  .optional();

export const createOrganizationSchema = z.object({
  name: z.string().min(1).max(255),
  slug: slugSchema.optional(),
  description: z.string().max(1000).optional(),
  plan: organizationPlanSchema.default("free"),
  ownerId: uuidSchema.optional(),
  settings: settingsSchema,
});

export const updateOrganizationSchema = z.object({
  name: z.string().min(1).max(255),
  slug: slugSchema.optional(),
  description: z.string().max(1000).nullable().optional(),
  logoUrl: z.string().url().nullable().optional(),
  plan: organizationPlanSchema.optional(),
  settings: settingsSchema,
});

export const patchOrganizationSchema = z
  .object({
    name: z.string().min(1).max(255).optional(),
    slug: slugSchema.optional(),
    description: z.string().max(1000).nullable().optional(),
    logoUrl: z.string().url().nullable().optional(),
    plan: organizationPlanSchema.optional(),
    settings: settingsSchema,
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });

export const listOrganizationsQuerySchema = paginationQuerySchema.extend({
  search: searchSchema,
  status: organizationStatusSchema.optional(),
  sortBy: z.enum(["name", "createdAt", "updatedAt"]).default("createdAt"),
  sortOrder: sortOrderSchema,
});

export const organizationIdParamSchema = z.object({
  id: uuidSchema,
});

export const organizationSlugParamSchema = z.object({
  slug: slugSchema,
});

export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;
export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;
export type PatchOrganizationInput = z.infer<typeof patchOrganizationSchema>;
export type ListOrganizationsQuery = z.infer<typeof listOrganizationsQuerySchema>;
