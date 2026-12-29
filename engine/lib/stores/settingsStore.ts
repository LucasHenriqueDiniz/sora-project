import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

interface SettingsStore {
  language: string;
  /** Milliseconds per letter. Zero shows the whole line at once. */
  dialogSpeed: number;
  autoSkip: boolean;
  /** From 0 to 5. */
  musicVolume: number;
  soundVolume: number;

  setLanguage: (lang: string) => void;
  setDialogSpeed: (speed: number) => void;
  setAutoSkip: (auto: boolean) => void;
  setMusicVolume: (volume: number) => void;
  setSoundVolume: (volume: number) => void;
}

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      language: "en",
      dialogSpeed: 30,
      autoSkip: false,
      musicVolume: 3,
      soundVolume: 4,

      setLanguage: (lang) => set({ language: lang }),
      setDialogSpeed: (speed) => set({ dialogSpeed: speed }),
      setAutoSkip: (auto) => set({ autoSkip: auto }),
      setMusicVolume: (volume) => set({ musicVolume: volume }),
      setSoundVolume: (volume) => set({ soundVolume: volume }),
    }),
    {
      name: "settings-storage",
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
