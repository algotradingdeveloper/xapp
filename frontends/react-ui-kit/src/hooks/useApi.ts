import {
  useQuery,
  useMutation,
  useQueryClient,
  type UseQueryOptions,
  type UseMutationOptions,
} from "@tanstack/react-query";
import { getApiClient, ApiError } from "../api/client";

/**
 * Hook for GET requests using TanStack Query.
 *
 * @param queryKey - TanStack Query cache key
 * @param path - API path (e.g., "/api/v1/users")
 * @param options - Additional TanStack Query options
 */
export function useApiQuery<T>(
  queryKey: readonly unknown[],
  path: string,
  options?: Omit<UseQueryOptions<T, ApiError>, "queryKey" | "queryFn">
) {
  return useQuery<T, ApiError>({
    queryKey,
    queryFn: async () => {
      const client = getApiClient();
      return client.get<T>(path);
    },
    ...options,
  });
}

/**
 * Hook for POST requests using TanStack Query mutations.
 *
 * @param path - API path (e.g., "/api/v1/users")
 * @param options - Additional TanStack Mutation options
 */
export function useApiPost<TData, TBody = unknown>(
  path: string,
  options?: Omit<UseMutationOptions<TData, ApiError, TBody>, "mutationFn">
) {
  return useMutation<TData, ApiError, TBody>({
    mutationFn: async (body) => {
      const client = getApiClient();
      return client.post<TData>(path, body);
    },
    ...options,
  });
}

/**
 * Hook for PUT requests using TanStack Query mutations.
 */
export function useApiPut<TData, TBody = unknown>(
  path: string,
  options?: Omit<UseMutationOptions<TData, ApiError, TBody>, "mutationFn">
) {
  return useMutation<TData, ApiError, TBody>({
    mutationFn: async (body) => {
      const client = getApiClient();
      return client.put<TData>(path, body);
    },
    ...options,
  });
}

/**
 * Hook for PATCH requests using TanStack Query mutations.
 */
export function useApiPatch<TData, TBody = unknown>(
  path: string,
  options?: Omit<UseMutationOptions<TData, ApiError, TBody>, "mutationFn">
) {
  return useMutation<TData, ApiError, TBody>({
    mutationFn: async (body) => {
      const client = getApiClient();
      return client.patch<TData>(path, body);
    },
    ...options,
  });
}

/**
 * Hook for DELETE requests using TanStack Query mutations.
 */
export function useApiDelete<TData = void>(
  path: string,
  options?: Omit<UseMutationOptions<TData, ApiError, void>, "mutationFn">
) {
  return useMutation<TData, ApiError, void>({
    mutationFn: async () => {
      const client = getApiClient();
      return client.delete<TData>(path);
    },
    ...options,
  });
}

/**
 * Convenience hook to get the query client for manual cache operations.
 */
export function useApiQueryClient() {
  return useQueryClient();
}
