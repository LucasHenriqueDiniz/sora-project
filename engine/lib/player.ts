import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { create } from "zustand";
import sample from "@/data/story.json";
import { advance, canResume, choose, parseStory, start, type Choice, type Progress, type Step, type Story } from "./story";

const SAVE = "sora:save";
/** The editor leaves a story here before it opens the engine with ?preview. */
const PREVIEW = "sora:preview";

interface Player {
  ready: boolean;
  /** Opened by the editor: nothing is saved. */
  preview: boolean;
  story: Story;
  screen: "title" | "game";
  progress: Progress | null;
  saved: Progress | null;
  notices: { id: number; text: string }[];

  load: () => Promise<void>;
  begin: (from?: string) => void;
  resume: () => void;
  next: () => void;
  choose: (choice: Choice) => void;
  toTitle: () => void;
  dismiss: (id: number) => void;
}

let noticeId = 0;

export const usePlayer = create<Player>((set, get) => {
  const show = ({ progress, notices }: Step) => {
    set((state) => ({
      screen: "game",
      progress,
      saved: progress.ended ? null : progress,
      notices: [...state.notices, ...notices.map((text) => ({ id: ++noticeId, text }))],
    }));
    if (get().preview) return;
    const write = progress.ended
      ? AsyncStorage.removeItem(SAVE)
      : AsyncStorage.setItem(SAVE, JSON.stringify({ title: get().story.title, progress }));
    write.catch(() => {});
  };

  return {
    ready: false,
    preview: false,
    story: sample as unknown as Story,
    screen: "title",
    progress: null,
    saved: null,
    notices: [],

    load: async () => {
      const query = Platform.OS === "web" ? new URLSearchParams(window.location.search) : null;
      if (query?.has("preview")) {
        try {
          const story = parseStory(window.localStorage.getItem(PREVIEW) ?? "");
          set({ ready: true, preview: true, story });
          const from = query.get("from");
          if (from) get().begin(from);
          return;
        } catch {
          // No story left by the editor: play the sample.
        }
      }
      let saved: Progress | null = null;
      try {
        const save = JSON.parse((await AsyncStorage.getItem(SAVE)) ?? "null");
        if (save?.title === get().story.title && canResume(get().story, save.progress)) saved = save.progress;
      } catch {
        // A broken save counts as no save.
      }
      set({ ready: true, saved });
    },

    begin: (from) => {
      set({ notices: [] });
      show(start(get().story, from));
    },
    resume: () => set((state) => ({ screen: "game", progress: state.saved, notices: [] })),
    next: () => {
      const { story, progress } = get();
      if (progress && !progress.ended) show(advance(story, progress));
    },
    choose: (choice) => {
      const { story, progress } = get();
      if (progress && !progress.ended) show(choose(story, progress, choice));
    },
    toTitle: () => set({ screen: "title", notices: [] }),
    dismiss: (id) => set((state) => ({ notices: state.notices.filter((notice) => notice.id !== id) })),
  };
});
