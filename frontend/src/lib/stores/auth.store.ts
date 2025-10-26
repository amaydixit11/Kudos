// src/lib/stores/auth.store.ts
import { Page, User } from "@/types";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

interface AuthState {
  token: string | null;
  user: User | null;
  page: Page | null;
  isAuthenticated: boolean;
  isLoading: boolean;

  // Actions
  setAuth: (token: string, user: User) => void;
  setPage: (page: Page) => void;
  updateUser: (user: Partial<User>) => void;
  updatePage: (page: Partial<Page>) => void;
  logout: () => void;
  setLoading: (loading: boolean) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      page: null,
      isAuthenticated: false,
      isLoading: true,

      setAuth: (token, user) => {
        set({
          token,
          user,
          isAuthenticated: true,
          isLoading: false,
        });
      },

      setPage: (page) => {
        set({ page });
      },

      updateUser: (userData) => {
        set((state) => ({
          user: state.user ? { ...state.user, ...userData } : null,
        }));
      },

      updatePage: (pageData) => {
        set((state) => ({
          page: state.page ? { ...state.page, ...pageData } : null,
        }));
      },

      logout: () => {
        set({
          token: null,
          user: null,
          page: null,
          isAuthenticated: false,
          isLoading: false,
        });
      },

      setLoading: (loading) => {
        set({ isLoading: loading });
      },
    }),
    {
      name: "kudos-auth",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        token: state.token,
        user: state.user,
        page: state.page,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);
