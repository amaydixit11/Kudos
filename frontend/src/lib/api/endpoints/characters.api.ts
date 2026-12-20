import { api } from "../client";

export interface Character {
  username: string;
  display_name: string;
  bio: string | null;
  traits: Record<string, string>;
  diary: { week: number; date: string; note: string }[];
  token_balance: number;
  total_tokens_earned: number;
}

export const charactersApi = {
  getAll: () => api.get<{ characters: Character[] }>("/characters"),
};
