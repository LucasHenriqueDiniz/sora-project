import { create } from "zustand";
import sampleFile from "@engine/data/story.json";
import { parseStory } from "@engine/lib/story/check";
import type { Scene, Story } from "@engine/lib/story/types";
import { arrange, NODE_WIDTH, placed } from "./layout";
import * as storage from "./storage";
import type { Project } from "./storage";

export const sampleStory = sampleFile as unknown as Story;

export const blankStory = (title: string, author: string): Story => ({
  format: 1,
  title,
  author,
  start: "scene_1",
  scenes: {
    scene_1: {
      name: "First scene",
      background: "street",
      characters: [{ id: "protagonist", motion: "fade" }],
      lines: [{ text: "Once upon a time..." }],
      ending: { title: "The End" },
    },
  },
});

const HISTORY = 100;

interface Studio {
  project: Project | null;
  story: Story;
  /** The story as it is on disk. */
  saved: Story;
  past: Story[];
  future: Story[];
  selected: string | null;
  line: number;
  view: "nodes" | "code";
  /** The engine is open on top, from this scene or from the title. */
  playing: { from?: string } | null;
  error: string | null;
  message: string | null;

  create: (folder: string, name: string, author: string, sample: boolean) => Promise<void>;
  open: (path: string) => Promise<void>;
  save: () => Promise<boolean>;
  close: () => void;

  /** Changes a copy of the story. Edits with the same key in a row are undone together. */
  edit: (change: (story: Story) => void, key?: string) => void;
  undo: () => void;
  redo: () => void;

  select: (id: string | null, line?: number) => void;
  setLine: (line: number) => void;
  setView: (view: "nodes" | "code") => void;
  play: (from?: string) => void;
  stop: () => void;
  fail: (error: unknown) => void;
  clear: () => void;

  addScene: (from?: { scene: string; choice?: number }, at?: { x: number; y: number }) => void;
  removeScene: (id: string) => void;
  tidy: () => void;
}

const empty = blankStory("", "");
let lastKey: string | undefined;
let lastEdit = 0;

export const useStudio = create<Studio>((set, get) => {
  const show = (opened: storage.OpenedProject) => {
    const { story: text, ...project } = opened;
    const story = placed(text.trim() ? parseStory(text) : blankStory(project.name, project.author));
    storage.remember(project);
    lastKey = undefined;
    set({ project, story, saved: story, past: [], future: [], selected: story.start, line: 0, view: "nodes", playing: null, error: null, message: null });
  };

  return {
    project: null,
    story: empty,
    saved: empty,
    past: [],
    future: [],
    selected: null,
    line: 0,
    view: "nodes",
    playing: null,
    error: null,
    message: null,

    create: async (folder, name, author, sample) => {
      const story = placed(sample ? { ...structuredClone(sampleStory), title: name, author } : blankStory(name, author));
      show(await storage.createProject(folder, name, author, write(story)));
    },
    open: async (path) => show(await storage.openProject(path)),
    save: async () => {
      const { project, story } = get();
      if (!project) return false;
      try {
        await storage.saveStory(project, write(story));
        set({ saved: story, message: "Saved" });
        return true;
      } catch (error) {
        get().fail(error);
        return false;
      }
    },
    close: () => set({ project: null, playing: null, past: [], future: [], error: null, message: null }),

    edit: (change, key) => {
      const { story, past } = get();
      const next = structuredClone(story);
      change(next);
      const together = key !== undefined && key === lastKey && Date.now() - lastEdit < 1200;
      lastKey = key;
      lastEdit = Date.now();
      set({ story: next, past: together ? past : [...past, story].slice(-HISTORY), future: [] });
    },
    undo: () => {
      const { past, story, future, selected } = get();
      const previous = past[past.length - 1];
      if (!previous) return;
      lastKey = undefined;
      set({ story: previous, past: past.slice(0, -1), future: [story, ...future], selected: still(previous, selected) });
    },
    redo: () => {
      const { past, story, future, selected } = get();
      if (!future.length) return;
      lastKey = undefined;
      set({ story: future[0], past: [...past, story], future: future.slice(1), selected: still(future[0], selected) });
    },

    select: (id, line = 0) => set({ selected: id, line }),
    setLine: (line) => set({ line }),
    setView: (view) => set({ view }),
    play: (from) => set({ playing: { from } }),
    stop: () => set({ playing: null }),
    fail: (error) => set({ error: error instanceof Error ? error.message : String(error) }),
    clear: () => set({ error: null, message: null }),

    addScene: (from, at) => {
      const { story, edit } = get();
      let number = Object.keys(story.scenes).length + 1;
      while (story.scenes[`scene_${number}`]) number++;
      const id = `scene_${number}`;
      const origin = from ? story.scenes[from.scene] : undefined;
      edit((draft) => {
        const parent = from && draft.scenes[from.scene];
        draft.scenes[id] = {
          name: `Scene ${number}`,
          background: parent?.background ?? "street",
          characters: structuredClone(parent?.characters ?? []).map(({ id: who, emotion }) => ({ id: who, emotion })),
          lines: [{ text: "" }],
          position: at ?? free(story, { x: (origin?.position?.x ?? 0) + NODE_WIDTH + 110, y: (origin?.position?.y ?? 0) + (from?.choice ?? 0) * 260 }),
        };
        if (parent) connect(parent, id, from.choice);
      });
      set({ selected: id, line: 0 });
    },
    removeScene: (id) => {
      const { story, edit, selected } = get();
      if (id === story.start) return;
      edit((draft) => {
        delete draft.scenes[id];
        for (const scene of Object.values(draft.scenes)) {
          if (scene.next) scene.next = scene.next.filter((branch) => branch.to !== id);
          // A choice keeps its text and shows up as a problem until it gets a new scene.
          for (const choice of scene.choices ?? []) {
            if (choice.to === id) choice.to = "";
            if (choice.effects?.later?.scene === id) delete choice.effects.later;
          }
          if (scene.effects?.later?.scene === id) delete scene.effects.later;
        }
      });
      if (selected === id) set({ selected: story.start, line: 0 });
    },
    tidy: () => {
      const { story, edit } = get();
      const places = arrange(story);
      edit((draft) => {
        for (const [id, scene] of Object.entries(draft.scenes)) scene.position = places[id];
      });
    },
  };
});

export const write = (story: Story) => JSON.stringify(story, null, 2) + "\n";

/** Makes a scene, or one of its choices, lead somewhere. */
export function connect(scene: Scene, to: string, choice?: number) {
  if (choice !== undefined) {
    if (scene.choices?.[choice]) scene.choices[choice].to = to;
    return;
  }
  if (scene.choices?.length) return;
  delete scene.ending;
  const open = scene.next?.find((branch) => !branch.if);
  if (open) open.to = to;
  else scene.next = [...(scene.next ?? []), { to }];
}

const still = (story: Story, id: string | null) => (id && story.scenes[id] ? id : story.start);

/** The nearest place downwards with no scene on it. */
function free(story: Story, at: { x: number; y: number }) {
  const place = { ...at };
  const taken = () =>
    Object.values(story.scenes).some(
      ({ position }) => position && Math.abs(position.x - place.x) < NODE_WIDTH && Math.abs(position.y - place.y) < 200
    );
  while (taken()) place.y += 60;
  return place;
}
