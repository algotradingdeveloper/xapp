import { useCallback } from "react";
import { useAuthStore } from "../stores/authStore";
import { useTenantStore } from "../stores/tenantStore";
import { getApiClient } from "../api/client";
import type {
  User,
  TokenResponse,
  LoginRequest,
} from "../api/types";

/**
 * Authentication hook providing login, logout, refresh, and current user.
 * Manages both auth and tenant state.
 */
export function useAuth() {
  const {
    user,
    isAuthenticated,
    accessToken,
    login: storeLogin,
    logout: storeLogout,
    refresh: storeRefresh,
    setUser,
  } = useAuthStore();
  const { clearTenant } = useTenantStore();

  const login = useCallback(
    async (credentials: LoginRequest): Promise<TokenResponse> => {
      const client = getApiClient();
      const tokens = await client.post<TokenResponse>(
        "/api/v1/auth/login",
        credentials
      );

      if (!tokens.mfaRequired) {
        // Fetch user profile after login
        // Temporarily set tokens so the next request is authenticated
        storeRefresh(tokens);
        const me = await client.get<User>("/api/v1/users/me");
        storeLogin(me, tokens);
      }

      return tokens;
    },
    [storeLogin, storeRefresh]
  );

  const logout = useCallback(async () => {
    try {
      const client = getApiClient();
      await client.post("/api/v1/auth/logout");
    } catch {
      // Best-effort server-side logout
    } finally {
      storeLogout();
      clearTenant();
    }
  }, [storeLogout, clearTenant]);

  const refreshSession = useCallback(async () => {
    const client = getApiClient();
    const refreshToken = useAuthStore.getState().refreshToken;
    if (!refreshToken) {
      throw new Error("No refresh token available");
    }

    const tokens = await client.post<TokenResponse>("/api/v1/auth/refresh", {
      refreshToken,
    });
    storeRefresh(tokens);
    return tokens;
  }, [storeRefresh]);

  const fetchCurrentUser = useCallback(async (): Promise<User> => {
    const client = getApiClient();
    const me = await client.get<User>("/api/v1/users/me");
    setUser(me);
    return me;
  }, [setUser]);

  return {
    user,
    isAuthenticated,
    accessToken,
    login,
    logout,
    refresh: refreshSession,
    fetchCurrentUser,
  };
}
