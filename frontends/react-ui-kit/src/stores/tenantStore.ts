import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { Organization } from "../api/types";

export interface TenantState {
  /** The currently selected organization */
  currentOrg: Organization | null;
  /** List of organizations the user belongs to */
  organizations: Organization[];

  /** Switch the active organization context */
  switchOrg: (org: Organization) => void;
  /** Set available organizations */
  setOrganizations: (orgs: Organization[]) => void;
  /** Clear tenant state (on logout) */
  clearTenant: () => void;
}

export const useTenantStore = create<TenantState>()(
  persist(
    (set) => ({
      currentOrg: null,
      organizations: [],

      switchOrg: (org) => set({ currentOrg: org }),

      setOrganizations: (orgs) =>
        set((state) => ({
          organizations: orgs,
          // Auto-select first org if none selected
          currentOrg: state.currentOrg ?? orgs[0] ?? null,
        })),

      clearTenant: () =>
        set({
          currentOrg: null,
          organizations: [],
        }),
    }),
    {
      name: "eaf-tenant",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        currentOrg: state.currentOrg,
        organizations: state.organizations,
      }),
    }
  )
);
