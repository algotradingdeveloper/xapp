import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { User, TokenResponse } from "../api/types";

export interface AuthState {
  /** The currently authenticated user, or null if not logged in */
  user: User | null;
  /** JWT access token */
  accessToken: string | null;
  /** Refresh token for obtaining new access tokens */
  refreshToken: string | null;
  /** Token expiry timestamp (epoch ms) */
  expiresAt: number | null;
  /** Whether the user is currently authenticated */
  isAuthenticated: boolean;

  /** Set auth state after successful login */
  login: (user: User, tokens: TokenResponse) => void;
  /** Clear all auth state */
  logout: () => void;
  /** Update tokens after a refresh */
  refresh: (tokens: TokenResponse) => void;
  /** Update the current user profile */
  setUser: (user: User) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      expiresAt: null,
      isAuthenticated: false,

      login: (user, tokens) =>
        set({
          user,
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
          expiresAt: Date.now() + tokens.expiresIn * 1000,
          isAuthenticated: true,
        }),

      logout: () =>
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
          expiresAt: null,
          isAuthenticated: false,
        }),

      refresh: (tokens) =>
        set({
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
          expiresAt: Date.now() + tokens.expiresIn * 1000,
        }),

      setUser: (user) => set({ user }),
    }),
    {
      name: "eaf-auth",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        expiresAt: state.expiresAt,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);
