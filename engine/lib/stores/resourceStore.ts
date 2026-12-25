import { create } from "zustand";

interface InventoryItem {
  id: string;
  quantity: number;
}

interface ResourceStore {
  money: number;
  inventory: InventoryItem[];

  // Actions
  addMoney: (amount: number) => void;
  removeMoney: (amount: number) => void;
  addItem: (itemId: string, quantity?: number) => void;
  removeItem: (itemId: string, quantity?: number) => void;
  hasItem: (itemId: string, quantity?: number) => boolean;
  resetProgress: () => void;
}

export const useResourceStore = create<ResourceStore>((set, get) => ({
  money: 0,
  inventory: [],

  addMoney: (amount) => set((state) => ({ money: state.money + amount })),

  removeMoney: (amount) => set((state) => ({ money: state.money - amount })),

  addItem: (itemId, quantity = 1) =>
    set((state) => {
      const existingItem = state.inventory.find((item) => item.id === itemId);
      if (existingItem) {
        return {
          inventory: state.inventory.map((item) => (item.id === itemId ? { ...item, quantity: item.quantity + quantity } : item)),
        };
      }
      return {
        inventory: [...state.inventory, { id: itemId, quantity }],
      };
    }),

  removeItem: (itemId, quantity = 1) =>
    set((state) => ({
      inventory: state.inventory.map((item) => (item.id === itemId ? { ...item, quantity: item.quantity - quantity } : item)).filter((item) => item.quantity > 0),
    })),

  hasItem: (itemId, quantity = 1) => {
    const item = get().inventory.find((item) => item.id === itemId);
    return item ? item.quantity >= quantity : false;
  },

  resetProgress: () => set({ money: 0, inventory: [] }),
}));
