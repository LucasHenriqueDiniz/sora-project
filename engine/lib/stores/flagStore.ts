import { create } from "zustand";

interface FlagStore {
  flags: Record<string, boolean>;
  relationships: Record<string, number>;

  // Actions
  setFlag: (flag: string, value: boolean) => void;
  getFlag: (flag: string) => boolean;
  setRelationship: (characterId: string, value: number) => void;
  changeRelationship: (characterId: string, amount: number) => void;
  getRelationship: (characterId: string) => number;
  resetProgress: () => void;
}

export const useFlagStore = create<FlagStore>((set, get) => ({
  flags: {},
  relationships: {},

  setFlag: (flag, value) => set((state) => ({ flags: { ...state.flags, [flag]: value } })),

  getFlag: (flag) => get().flags[flag] || false,

  setRelationship: (characterId, value) =>
    set((state) => ({
      relationships: { ...state.relationships, [characterId]: value },
    })),

  changeRelationship: (characterId, amount) =>
    set((state) => ({
      relationships: {
        ...state.relationships,
        [characterId]: (state.relationships[characterId] || 0) + amount,
      },
    })),

  getRelationship: (characterId) => get().relationships[characterId] || 0,

  resetProgress: () => set({ flags: {}, relationships: {} }),
}));
