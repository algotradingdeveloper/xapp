import { z } from "zod";
import {
  uuidSchema,
  slugSchema,
  searchSchema,
  teamRoleSchema,
  metadataSchema,
  paginationQuerySchema,
  sortOrderSchema,
} from "../../shared/schemas.js";

export const createTeamSchema = z.object({
  name: z.string().min(1).max(255),
  slug: slugSchema.optional(),
  description: z.string().max(1000).optional(),
  metadata: metadataSchema,
  memberIds: z.array(uuidSchema).optional(),
});

export const updateTeamSchema = z.object({
  name: z.string().min(1).max(255),
  slug: slugSchema.optional(),
  description: z.string().max(1000).nullable().optional(),
  metadata: metadataSchema,
});

export const listTeamsQuerySchema = paginationQuerySchema.extend({
  search: searchSchema,
  sortBy: z.enum(["name", "createdAt", "updatedAt", "memberCount"]).default("createdAt"),
  sortOrder: sortOrderSchema,
});

export const teamIdParamSchema = z.object({
  id: uuidSchema,
});

export const addTeamMemberSchema = z.object({
  userId: uuidSchema,
  role: teamRoleSchema.default("member"),
});

export const listTeamMembersQuerySchema = paginationQuerySchema.extend({
  role: teamRoleSchema.optional(),
});

export const teamMemberParamSchema = z.object({
  id: uuidSchema,
  userId: uuidSchema,
});

export type CreateTeamInput = z.infer<typeof createTeamSchema>;
export type UpdateTeamInput = z.infer<typeof updateTeamSchema>;
export type ListTeamsQuery = z.infer<typeof listTeamsQuerySchema>;
export type AddTeamMemberInput = z.infer<typeof addTeamMemberSchema>;
