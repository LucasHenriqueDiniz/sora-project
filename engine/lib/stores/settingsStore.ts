import { create } from "zustand";
import { persist } from "zustand/middleware";

interface SettingsStore {
  language: string;
  dialogSpeed: number;
  autoSkip: boolean;

  setLanguage: (lang: string) => void;
  setDialogSpeed: (speed: number) => void;
  setAutoSkip: (auto: boolean) => void;
}

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      language: "en",
      dialogSpeed: 50,
      autoSkip: false,

      setLanguage: (lang) => set({ language: lang }),
      setDialogSpeed: (speed) => set({ dialogSpeed: speed }),
      setAutoSkip: (auto) => set({ autoSkip: auto }),
    }),
    {
      name: "settings-storage",
    }
  )
);
