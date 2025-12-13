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
    (set, get) => ({
      token: null,
      user: null,
      page: null,
      isAuthenticated: false,
      isLoading: true,

      setAuth: (token, user) => {
        console.log("🔐 setAuth called with:", {
          token: token?.substring(0, 20) + "...",
          user,
        });
        console.trace("setAuth called from:"); // This will show us WHERE setAuth is being called from
        set({
          token,
          user,
          isAuthenticated: true,
          isLoading: false,
        });
      },

      setPage: (page) => {
        console.log("📄 setPage called with:", page);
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
        console.log("🚪 logout called");
        console.trace("logout called from:"); // This will show us WHERE logout is being called from
        set({
          token: null,
          user: null,
          page: null,
          isAuthenticated: false,
          isLoading: false,
        });
      },

      setLoading: (loading) => {
        const currentState = get();
        console.log(
          `⏳ setLoading(${loading}) - current token: ${
            currentState.token ? "EXISTS" : "NULL"
          }`
        );
        if (!loading && !currentState.token) {
          console.trace("setLoading(false) called with no token from:");
        }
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
      onRehydrateStorage: () => {
        console.log("💧 Starting hydration...");
        return (state, error) => {
          if (error) {
            console.error("💧 Hydration error:", error);
          } else {
            console.log("💧 Hydration complete:", state);
          }
        };
      },
    }
  )
);

// Intercept any changes to the store
if (typeof window !== "undefined") {
  const originalSetState = useAuthStore.setState;
  useAuthStore.setState = (update: any, replace?: boolean) => {
    const currentState = useAuthStore.getState();
    console.log("🔄 Store update detected:", {
      hadToken: !!currentState.token,
      update: typeof update === "function" ? "function" : update,
    });

    // Call original
    originalSetState(update, replace);

    // Check if token was cleared
    const newState = useAuthStore.getState();
    if (currentState.token && !newState.token) {
      console.error("⚠️ TOKEN WAS CLEARED!");
      console.trace("Token cleared by:");
    }
  };
}

// Debug helper
if (typeof window !== "undefined") {
  (window as any).checkAuthState = () => {
    const state = useAuthStore.getState();
    console.log("Current state:", state);
    console.log("LocalStorage:", localStorage.getItem("kudos-auth"));
  };
}
