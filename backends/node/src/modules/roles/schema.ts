import { z } from "zod";
import {
  uuidSchema,
  searchSchema,
  paginationQuerySchema,
  sortOrderSchema,
} from "../../shared/schemas.js";

export const createRoleSchema = z.object({
  name: z
    .string()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9][a-z0-9-]{0,98}[a-z0-9]$/, "Must be lowercase alphanumeric with hyphens"),
  displayName: z.string().min(1).max(255).optional(),
  description: z.string().max(1000).optional(),
  permissionIds: z.array(uuidSchema).optional(),
});

export const updateRoleSchema = z.object({
  name: z
    .string()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9][a-z0-9-]{0,98}[a-z0-9]$/),
  displayName: z.string().min(1).max(255).optional(),
  description: z.string().max(1000).nullable().optional(),
});

export const listRolesQuerySchema = paginationQuerySchema.extend({
  search: searchSchema,
  isBuiltIn: z.coerce.boolean().optional(),
  sortBy: z.enum(["name", "createdAt", "updatedAt"]).default("name"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
});

export const roleIdParamSchema = z.object({
  id: uuidSchema,
});

export const assignPermissionSchema = z.object({
  permissionId: uuidSchema,
  conditions: z.record(z.string(), z.string()).optional(),
});

export const rolePermissionParamSchema = z.object({
  id: uuidSchema,
  permissionId: uuidSchema,
});

export const listPermissionsQuerySchema = paginationQuerySchema.extend({
  resource: z.string().optional(),
  action: z.enum(["create", "read", "update", "delete", "manage", "execute"]).optional(),
  search: searchSchema,
});

export type CreateRoleInput = z.infer<typeof createRoleSchema>;
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;
export type ListRolesQuery = z.infer<typeof listRolesQuerySchema>;
export type AssignPermissionInput = z.infer<typeof assignPermissionSchema>;
export type ListPermissionsQuery = z.infer<typeof listPermissionsQuerySchema>;
