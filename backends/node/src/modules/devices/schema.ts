import { z } from "zod";
import {
  uuidSchema,
  searchSchema,
  deviceTypeSchema,
  metadataSchema,
  paginationQuerySchema,
  sortOrderSchema,
} from "../../shared/schemas.js";

export const registerDeviceSchema = z.object({
  name: z.string().min(1).max(255),
  deviceType: deviceTypeSchema,
  fingerprint: z.string().min(1).max(512),
  userAgent: z.string().max(1024).optional(),
  metadata: metadataSchema,
});

export const updateDeviceSchema = z.object({
  name: z.string().min(1).max(255),
  deviceType: deviceTypeSchema.optional(),
  metadata: metadataSchema,
});

export const listDevicesQuerySchema = paginationQuerySchema.extend({
  search: searchSchema,
  deviceType: deviceTypeSchema.optional(),
  trusted: z.coerce.boolean().optional(),
  userId: uuidSchema.optional(),
  sortBy: z.enum(["name", "deviceType", "createdAt", "lastSeenAt"]).default("createdAt"),
  sortOrder: sortOrderSchema,
});

export const deviceIdParamSchema = z.object({
  id: uuidSchema,
});

export const trustDeviceSchema = z
  .object({
    expiresAt: z.string().datetime().nullable().optional(),
    reason: z.string().max(500).optional(),
  })
  .optional();

export const revokeDeviceTrustSchema = z
  .object({
    reason: z.string().max(500).optional(),
    invalidateSessions: z.boolean().default(false),
  })
  .optional();

export type RegisterDeviceInput = z.infer<typeof registerDeviceSchema>;
export type UpdateDeviceInput = z.infer<typeof updateDeviceSchema>;
export type ListDevicesQuery = z.infer<typeof listDevicesQuerySchema>;
export type TrustDeviceInput = z.infer<typeof trustDeviceSchema>;
export type RevokeDeviceTrustInput = z.infer<typeof revokeDeviceTrustSchema>;
