import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { create } from "zustand";
import { foundAt } from "@core/album.ts";
import { keptFrom } from "@core/explore.ts";
import { advance, answer, canResume, choose, currentLine, fill, plain, resume, runOut, start, waitingFor } from "@core/run.ts";
import type { Choice, Cue, Progress, Turn, Value } from "@core/types.ts";
import { files } from "@/story/files";
import packed from "@/story/story.json";
import { load, placeFile, prepare, readGame, type Bundle } from "./bundle";

/** The editor leaves a story here before it opens the engine with ?preview, and again when the story changes. */
const PREVIEW = "sora:preview";
/** How many lines back the player can go. */
const MEMORY = 200;
/** How many of those a save keeps. */
const SAVED_MEMORY = 60;
export const SLOTS = 8;

/** A line the player has been through, and what they picked after it. */
export interface Moment {
  progress: Progress;
  picked?: string;
}

export interface Save {
  progress: Progress;
  past: Moment[];
  /** When it was made, in milliseconds. */
  at: number;
  line: string;
}

interface Player {
  ready: boolean;
  /** Opened by the editor: nothing is saved. */
  preview: boolean;
  bundle: Bundle;
  screen: "title" | "game";
  progress: Progress | null;
  /** What happened on the way to this line. Changes on every step, even when empty. */
  cues: Cue[];
  /** Counts the lines, games and questions. The same one again, as when a scene goes back to its start, is a new turn. */
  turn: number;
  past: Moment[];
  /** The player came back to this line, so it does not get typed again. */
  again: boolean;
  notices: { id: number; text: string }[];
  /** The save the engine keeps by itself, and the ones the player made. */
  auto: Save | null;
  saves: (Save | null)[];
  seen: Record<string, true>;
  /** Nobody had read this line before. Skipping stops here. */
  fresh: boolean;
  endings: string[];
  /** What the player has come across, by path: `places/street`, `people/rin`, `words/VRM`. */
  found: Record<string, true>;
  /** The scenes they have been to, and the first words of each. */
  been: Record<string, string>;
  /** What the ends reached so far leave for the next time through the story. */
  kept: Record<string, Value>;
  playing: "by-hand" | "auto" | "skip";

  load: () => Promise<void>;
  begin: () => void;
  open: (save: Save) => void;
  save: (slot: number) => void;
  next: () => void;
  choose: (choice: Choice) => void;
  /** Nobody picked in time. `said` is how the log tells it. */
  runOut: (said: string) => void;
  /** Goes on with what a game, or the player, gave back. */
  answer: (given?: Value) => void;
  /** Goes back to a scene, with everything as it was the last time there. */
  visit: (scene: string) => Promise<void>;
  /** Undoes the last line, choices included. */
  back: () => void;
  play: (how: Player["playing"]) => void;
  toTitle: () => void;
  dismiss: (id: number) => void;
}

let noticeId = 0;
/** How each scene was when the player last came into it. Each one is kept apart, because a long story has hundreds. */
const doors = new Map<string, Progress>();

export const usePlayer = create<Player>((set, get) => {
  const key = (name: string) => `sora:${get().bundle.story.title}:${name}`;
  const store = (name: string, value: unknown) => {
    if (!get().preview) AsyncStorage.setItem(key(name), JSON.stringify(value)).catch(() => {});
  };
  const recall = async <T>(name: string, fallback: T): Promise<T> => {
    try {
      return (JSON.parse((await AsyncStorage.getItem(key(name))) ?? "null") as T) ?? fallback;
    } catch {
      return fallback;
    }
  };

  const snapshot = (progress: Progress, past: Moment[]): Save => {
    const line = currentLine(get().bundle.story, progress);
    return { progress, past: past.slice(-SAVED_MEMORY), at: Date.now(), line: line ? plain(fill(line.text, progress.values)) : "" };
  };

  const show = ({ progress, cues }: Turn, past: Moment[], again = false) => {
    const { bundle, endings, seen, found, been, notices, turn, progress: before } = get();
    if (before?.scene !== progress.scene) prepare(bundle, progress.scene);
    const auto = progress.ended ? null : snapshot(progress, past);
    const mark = lineKey(bundle, progress);
    const finds = foundAt(bundle.story, progress).filter((path) => !found[path]);
    const { scene } = progress;
    const entered = cues.some((cue) => cue.do === "enter" && cue.scene === scene);
    set({
      screen: "game",
      progress,
      cues,
      turn: turn + 1,
      again,
      past: past.slice(-MEMORY),
      auto,
      fresh: Boolean(mark && !seen[mark]),
      seen: mark ? { ...seen, [mark]: true } : seen,
      found: finds.length ? { ...found, ...Object.fromEntries(finds.map((path) => [path, true as const])) } : found,
      been: entered ? { ...been, [scene]: auto?.line ?? "" } : been,
      notices: [...notices, ...cues.flatMap((cue) => (cue.do === "notice" ? [{ id: ++noticeId, text: cue.text }] : []))],
    });
    store("auto", auto);
    if (mark && !seen[mark]) store("seen", get().seen);
    if (finds.length) store("found", get().found);
    if (entered) {
      doors.set(scene, progress);
      store(`been:${scene}`, progress);
      if (been[scene] !== get().been[scene]) store("been", get().been);
    }
    if (progress.ended) {
      set({ playing: "by-hand", kept: { ...get().kept, ...keptFrom(bundle.story, progress.values) }, endings: [...new Set([...endings, progress.ended.title])] });
      store("kept", get().kept);
      store("endings", get().endings);
    }
    tell();
  };

  /** Lets the editor show where the story is and what the values are. */
  const tell = () => {
    const { preview, progress, screen } = get();
    if (preview) window.parent.postMessage({ sora: "progress", progress: screen === "game" ? progress : null }, window.location.origin);
  };

  const readPreview = (): Bundle | null => {
    try {
      const bundle = JSON.parse(window.sessionStorage.getItem(PREVIEW) ?? "null") as Bundle | null;
      return bundle?.story?.scenes && bundle.library && bundle.files ? bundle : null;
    } catch {
      return null;
    }
  };

  return {
    ready: false,
    preview: false,
    bundle: { ...(packed as unknown as Omit<Bundle, "files">), files },
    screen: "title",
    progress: null,
    cues: [],
    turn: 0,
    past: [],
    again: false,
    notices: [],
    auto: null,
    saves: Array(SLOTS).fill(null),
    seen: {},
    fresh: false,
    endings: [],
    found: {},
    been: {},
    kept: {},
    playing: "by-hand",

    load: async () => {
      const query = Platform.OS === "web" ? new URLSearchParams(window.location.search) : null;
      const bundle = query?.has("preview") ? readPreview() : null;
      if (query && bundle) {
        set({ preview: true, bundle });
        const scene = query.get("scene");
        const values = JSON.parse(query.get("values") ?? "{}") as Record<string, Value>;
        if (scene && bundle.story.scenes[scene]) show(start(bundle.story, scene, Number(query.get("step") ?? 0), values), []);
        set({ ready: true });
        // The story changed in the editor: stay on the same line whenever it still exists.
        window.addEventListener("storage", (event) => {
          const next = event.key === PREVIEW ? readPreview() : null;
          if (!next) return;
          const { progress } = get();
          set({ bundle: next });
          if (!progress || progress.ended) return;
          if (!next.story.scenes[progress.scene]) return get().toTitle();
          const now = start(next.story, progress.scene, progress.step, progress.values).progress;
          if (now.scene === progress.scene && !now.ended) set({ progress: { ...progress, step: now.step, stage: now.stage }, cues: [] });
        });
        return;
      }
      const game = readGame();
      if (game) set({ bundle: game });
      if (game?.at) {
        set({ preview: true });
        show(start(game.story, game.at.scene, game.at.step, game.at.values), [], true);
        return set({ ready: true });
      }
      const { story } = get().bundle;
      /** The story may have changed since. A save goes on from the line it was on, wherever that is now. */
      const fits = (save: Save | null): Save | null => {
        const progress = save && resume(story, save.progress, save.line);
        return progress && { ...save, progress, past: (save.past ?? []).filter((moment) => canResume(story, moment.progress)) };
      };
      const [auto, saves, seen, endings, found, been, kept] = await Promise.all([
        recall<Save | null>("auto", null),
        recall<(Save | null)[]>("saves", []),
        recall<Record<string, true>>("seen", {}),
        recall<string[]>("endings", []),
        recall<Record<string, true>>("found", {}),
        recall<Record<string, string>>("been", {}),
        recall<Record<string, Value>>("kept", {}),
      ]);
      const cover = placeFile(get().bundle, story.cover);
      if (cover !== undefined) await load(cover);
      set({ ready: true, auto: fits(auto), saves: Array.from({ length: SLOTS }, (_, slot) => fits(saves[slot] ?? null)), seen, endings, found, been, kept });
      prepare(get().bundle, story.start);
    },

    begin: () => {
      set({ notices: [], playing: "by-hand" });
      show(start(get().bundle.story, undefined, 0, get().kept), []);
    },
    open: (save) => {
      set({ notices: [], playing: "by-hand" });
      show({ progress: save.progress, cues: [] }, save.past, true);
    },
    save: (slot) => {
      const { progress, past, saves } = get();
      if (!progress || progress.ended) return;
      set({ saves: saves.map((save, index) => (index === slot ? snapshot(progress, past) : save)) });
      store("saves", get().saves);
    },
    next: () => {
      const { bundle, progress, past } = get();
      const turn = progress && advance(bundle.story, progress);
      // The same progress comes back while the story waits for an answer.
      if (progress && turn && turn.progress !== progress) show(turn, [...past, { progress }]);
    },
    choose: (choice) => {
      const { bundle, progress, past } = get();
      if (progress && !progress.ended) show(choose(bundle.story, progress, choice), [...past, { progress, picked: fill(choice.text, progress.values) }]);
    },
    runOut: (said) => {
      const { bundle, progress, past } = get();
      const turn = progress && runOut(bundle.story, progress);
      if (progress && turn && turn.progress !== progress) show(turn, [...past, { progress, picked: said }]);
    },
    visit: async (scene) => {
      const { bundle, preview, been, kept } = get();
      const { story } = bundle;
      if (!story.scenes[scene]) return;
      const then = doors.get(scene) ?? (preview ? null : await recall<Progress | null>(`been:${scene}`, null));
      const now = (then?.ended ? then : resume(story, then, been[scene] ?? "")) ?? start(story, scene, 0, then?.values ?? kept).progress;
      // The way back leads to where they were, so nobody loses their place by looking.
      const { progress, past, auto } = get();
      const from = progress ? { progress, past } : auto;
      set({ notices: [], playing: "by-hand" });
      show({ progress: now, cues: [] }, from && !from.progress.ended ? [...from.past, { progress: from.progress }] : [], true);
    },
    answer: (given) => {
      const { bundle, progress, past } = get();
      // It does not go in the past: the way back goes over it, to the line before.
      if (progress && waitingFor(bundle.story, progress)) show(answer(bundle.story, progress, given), past);
    },
    back: () => {
      const { past } = get();
      const last = past[past.length - 1];
      if (!last) return;
      set({ playing: "by-hand", notices: [] });
      show({ progress: last.progress, cues: [] }, past.slice(0, -1), true);
    },
    play: (playing) => set({ playing }),
    toTitle: () => {
      set({ screen: "title", notices: [], playing: "by-hand" });
      tell();
    },
    dismiss: (id) => set((state) => ({ notices: state.notices.filter((notice) => notice.id !== id) })),
  };
});

/** Names a line by its words too, so an edited line counts as new. */
function lineKey({ story }: Bundle, progress: Progress): string | null {
  const line = currentLine(story, progress);
  if (!line) return null;
  let hash = 0;
  for (let index = 0; index < line.text.length; index++) hash = (hash * 31 + line.text.charCodeAt(index)) | 0;
  return `${progress.scene}:${(hash >>> 0).toString(36)}`;
}
