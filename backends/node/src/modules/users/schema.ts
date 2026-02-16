import { z } from "zod";
import {
  uuidSchema,
  emailSchema,
  passwordSchema,
  displayNameSchema,
  searchSchema,
  userStatusSchema,
  paginationQuerySchema,
  sortOrderSchema,
} from "../../shared/schemas.js";

export const createUserSchema = z.object({
  email: emailSchema,
  displayName: displayNameSchema,
  password: passwordSchema.optional(),
  roleIds: z.array(uuidSchema).optional(),
  sendInvitation: z.boolean().default(true),
});

export const updateUserSchema = z.object({
  displayName: displayNameSchema,
  avatarUrl: z.string().url().nullable().optional(),
  status: userStatusSchema.optional(),
});

export const patchUserSchema = z
  .object({
    displayName: displayNameSchema.optional(),
    avatarUrl: z.string().url().nullable().optional(),
    status: userStatusSchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });

export const listUsersQuerySchema = paginationQuerySchema.extend({
  search: searchSchema,
  status: userStatusSchema.optional(),
  roleId: uuidSchema.optional(),
  sortBy: z.enum(["displayName", "email", "createdAt", "updatedAt", "status"]).default("createdAt"),
  sortOrder: sortOrderSchema,
});

export const userIdParamSchema = z.object({
  id: uuidSchema,
});

export const assignRoleSchema = z.object({
  roleId: uuidSchema,
  expiresAt: z.string().datetime().nullable().optional(),
});

export const deactivateUserSchema = z
  .object({
    reason: z.string().max(500).optional(),
  })
  .optional();

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type PatchUserInput = z.infer<typeof patchUserSchema>;
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
export type AssignRoleInput = z.infer<typeof assignRoleSchema>;
