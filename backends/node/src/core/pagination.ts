import { z } from "zod";

// ──────────────────────────────────────────────
// Pagination types
// ──────────────────────────────────────────────

export interface PaginationParams {
  page: number;
  pageSize: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: PaginationMeta;
}

// ──────────────────────────────────────────────
// Zod schema for query params
// ──────────────────────────────────────────────

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.string().optional(),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

// ──────────────────────────────────────────────
// Helpers
// ──────────────────────────────────────────────

export function parsePagination(query: Record<string, unknown>): PaginationParams {
  const parsed = paginationQuerySchema.parse(query);
  return {
    page: parsed.page,
    pageSize: parsed.pageSize,
    sortBy: parsed.sortBy,
    sortOrder: parsed.sortOrder,
  };
}

export function buildPaginationMeta(
  page: number,
  pageSize: number,
  totalItems: number,
): PaginationMeta {
  return {
    page,
    pageSize,
    totalItems,
    totalPages: Math.ceil(totalItems / pageSize) || 1,
  };
}

export function paginatedResult<T>(
  data: T[],
  totalItems: number,
  params: PaginationParams,
): PaginatedResponse<T> {
  return {
    data,
    pagination: buildPaginationMeta(params.page, params.pageSize, totalItems),
  };
}

/**
 * Calculates the SQL OFFSET from page-based pagination params.
 */
export function calculateOffset(params: PaginationParams): number {
  return (params.page - 1) * params.pageSize;
}
