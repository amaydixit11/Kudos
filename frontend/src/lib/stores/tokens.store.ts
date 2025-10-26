import { create } from "zustand";

// src/lib/stores/tokens.store.ts
interface TokensState {
  balance: number | null;
  earnedLifetime: number;
  spentLifetime: number;
  pendingSpend: {
    targetId: string | null;
    targetType: "post" | "comment" | null;
    amount: number;
  } | null;

  // Actions
  setBalance: (balance: number) => void;
  updateBalance: (change: number) => void;
  setPendingSpend: (
    targetId: string,
    targetType: "post" | "comment",
    amount: number
  ) => void;
  clearPendingSpend: () => void;
  recordSpend: (amount: number) => void;
  recordEarn: (amount: number) => void;
}

export const useTokensStore = create<TokensState>((set) => ({
  balance: null,
  earnedLifetime: 0,
  spentLifetime: 0,
  pendingSpend: null,

  setBalance: (balance) => set({ balance }),

  updateBalance: (change) => {
    set((state) => ({
      balance: state.balance !== null ? state.balance + change : null,
    }));
  },

  setPendingSpend: (targetId, targetType, amount) => {
    set({ pendingSpend: { targetId, targetType, amount } });
  },

  clearPendingSpend: () => set({ pendingSpend: null }),

  recordSpend: (amount) => {
    set((state) => ({
      spentLifetime: state.spentLifetime + amount,
      balance: state.balance !== null ? state.balance - amount : null,
    }));
  },

  recordEarn: (amount) => {
    set((state) => ({
      earnedLifetime: state.earnedLifetime + amount,
      balance: state.balance !== null ? state.balance + amount : null,
    }));
  },
}));
