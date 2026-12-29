import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export interface Settings {
  /** Milliseconds per letter. Zero shows the whole line at once. */
  textSpeed: number;
  /** Multiplies the size of the dialogue. */
  textSize: number;
  /** Skipping also goes through lines nobody has read yet. */
  skipUnread: boolean;
  /** The screen may shake and flash. */
  motion: boolean;
  /** Volumes go from 0 to 5. */
  music: number;
  sounds: number;
  voices: number;
}

export const useSettings = create<Settings>()(
  persist((): Settings => ({ textSpeed: 30, textSize: 1, skipUnread: false, motion: true, music: 3, sounds: 4, voices: 4 }), {
    name: "sora:settings",
    storage: createJSONStorage(() => AsyncStorage),
  })
);
