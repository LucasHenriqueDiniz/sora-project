import { create } from "zustand";
import { check, exits } from "@core/check.ts";
import { blankStory, readProject, stepAt, writeProject, type Project } from "@core/project.ts";
import type { Problem, Scene, Story } from "@core/types.ts";
import { disk, forget, remember } from "./disk";

export type View = "map" | "board" | "script" | "art" | "story";

const HISTORY = 200;
type Texts = Record<string, string>;

interface Studio {
  path: string | null;
  /** The text files of the story. Everything on screen comes from them. */
  texts: Texts;
  files: Record<string, number>;
  project: Project;
  problems: Problem[];
  past: Texts[];
  future: Texts[];
  view: View;
  scene: string;
  step: number;
  /** The script on screen, and the line to show when something asks for one. */
  file: string;
  jump: { line: number } | null;
  playing: { scene?: string; step?: number } | null;
  error: string | null;
  message: string | null;

  open: (path: string) => Promise<void>;
  create: (title: string, author: string, inside?: string) => Promise<void>;
  close: () => Promise<void>;
  /** Changes a copy of the story, and rewrites only the scripts it touched. */
  edit: (change: (story: Story) => void, key?: string) => void;
  /** Types into a script. Edits with the same key in a row are undone together. */
  type: (file: string, text: string, key?: string) => void;
  undo: () => void;
  redo: () => void;
  select: (scene: string, step?: number) => void;
  setView: (view: View) => void;
  goTo: (file: string, line: number) => void;
  /** The cursor is on this line of the script on screen. */
  cursor: (line: number) => void;
  play: (from?: { scene: string; step: number }) => Promise<void>;
  stop: () => void;
  addScene: (from?: { scene: string; choice?: number }) => void;
  removeScene: (id: string) => void;
  renameScene: (id: string, to: string) => void;
  bring: (file: string, content: Uint8Array) => Promise<void>;
  say: (message: string) => void;
  fail: (error: unknown) => void;
  clear: () => void;
}

const empty = readProject(writeProject(blankStory("")), []);
let lastKey: string | undefined;
let lastEdit = 0;

/** Files waiting to be written, a moment after the last change. */
const waiting = new Map<string, string>();
let timer: ReturnType<typeof setTimeout> | undefined;
let writing: Promise<void> = Promise.resolve();

export const useStudio = create<Studio>((set, get) => {
  /** Reads the story again from its texts, keeping the selection where it still makes sense. */
  const read = (texts: Texts, files = get().files) => {
    const project = readProject(texts, Object.keys(files));
    const { scene, step } = get();
    const still = project.story.scenes[scene] ? scene : project.story.start;
    return { texts, files, project, problems: check(project), scene: still, step: Math.min(step, Math.max(0, (project.story.scenes[still]?.steps.length ?? 1) - 1)) };
  };

  const flush = () => {
    clearTimeout(timer);
    timer = undefined;
    const { path } = get();
    writing = writing.then(async () => {
      for (const [file, text] of [...waiting]) {
        try {
          await disk.write(path!, file, text);
          if (waiting.get(file) === text) waiting.delete(file);
        } catch (error) {
          get().fail(error);
          return;
        }
      }
    });
    return writing;
  };

  const change = (texts: Texts, key?: string) => {
    const { texts: before, past } = get();
    const together = key !== undefined && key === lastKey && Date.now() - lastEdit < 1500;
    lastKey = key;
    lastEdit = Date.now();
    set({ ...read(texts), past: together ? past : [...past, before].slice(-HISTORY), future: [] });
    keep(before, texts);
  };

  /** Writes what is different, soon. */
  const keep = (before: Texts, after: Texts) => {
    for (const file of new Set([...Object.keys(before), ...Object.keys(after)])) {
      if (before[file] !== after[file]) waiting.set(file, after[file] ?? "");
    }
    if (!waiting.size) return;
    clearTimeout(timer);
    timer = setTimeout(flush, 400);
  };

  const travel = (from: "past" | "future") => {
    const { past, future, texts } = get();
    const to = from === "past" ? past[past.length - 1] : future[0];
    if (!to) return;
    lastKey = undefined;
    set({ ...read(to), past: from === "past" ? past.slice(0, -1) : [...past, texts], future: from === "past" ? [texts, ...future] : future.slice(1) });
    keep(texts, to);
  };

  /** Notices what another program, or an AI, wrote in the folder. */
  const watch = async () => {
    const { path, files } = get();
    if (!path || waiting.size) return;
    const now = await disk.stamps(path);
    if (get().path !== path || waiting.size || JSON.stringify(now) === JSON.stringify(files)) return;
    const folder = await disk.read(path);
    if (get().path !== path || waiting.size) return;
    const { texts, past } = get();
    const same = [...new Set([...Object.keys(texts), ...Object.keys(folder.texts)])].every((file) => (texts[file] ?? "") === (folder.texts[file] ?? ""));
    lastKey = undefined;
    set({ ...read(same ? texts : folder.texts, folder.files), ...(!same && { past: [...past, texts].slice(-HISTORY), future: [], message: "Updated from the files on disk" }) });
  };
  setInterval(() => void watch().catch(() => {}), 1000);

  return {
    path: null,
    texts: {},
    files: {},
    project: empty,
    problems: [],
    past: [],
    future: [],
    view: "map",
    scene: "",
    step: 0,
    file: "story.json",
    jump: null,
    playing: null,
    error: null,
    message: null,

    open: async (path) => {
      const { texts, files } = await disk.read(path);
      const opened = read(texts, files);
      const broken = opened.problems.find((problem) => problem.level === "error" && opened.project.problems.includes(problem));
      lastKey = undefined;
      remember({ path, title: opened.project.story.title });
      const { start } = opened.project.story;
      set({
        ...opened,
        path,
        past: [],
        future: [],
        view: broken ? "script" : "map",
        scene: start,
        step: 0,
        file: broken?.file ?? Object.keys(texts).find((file) => file.endsWith(".vn")) ?? "story.json",
        jump: broken ? { line: broken.line } : null,
        playing: null,
        error: null,
        message: null,
      });
    },
    create: async (title, author, inside) => {
      const story = blankStory(title, author);
      await get().open(await disk.create(slug(title, "-") || "story", writeProject(story), inside));
    },
    close: async () => {
      await flush();
      if (!waiting.size) set({ path: null, playing: null, error: null, message: null });
    },

    edit: (edit, key) => {
      const { project, texts } = get();
      const draft = structuredClone(project.story);
      edit(draft);
      const [before, after] = [writeProject(project.story), writeProject(draft)];
      const next = { ...texts };
      for (const file of new Set([...Object.keys(before), ...Object.keys(after)])) {
        if (before[file] === after[file]) continue;
        // Writing over a script that could not be read whole would lose what was not understood.
        if (project.problems.some((problem) => problem.level === "error" && problem.file === file)) {
          get().fail(new Error(`${file} has an error, so it can only be changed as text. Fix it in Script first.`));
          return;
        }
        next[file] = after[file] ?? "";
      }
      change(next, key);
    },
    type: (file, text, key) => change({ ...get().texts, [file]: text }, key ?? `type:${file}`),
    undo: () => travel("past"),
    redo: () => travel("future"),

    select: (scene, step = 0) => {
      const { project, file } = get();
      set({ scene, step, file: project.story.scenes[scene] ? `scenes/${project.story.scenes[scene].file}.vn` : file });
    },
    setView: (view) => {
      const { scene, step, project } = get();
      const mark = project.marks[scene];
      set({ view, jump: view === "script" && mark ? { line: mark.steps[step] ?? mark.scene } : null });
    },
    goTo: (file, line) => {
      const at = stepAt(get().project, file, line);
      set({ view: "script", file, jump: { line }, ...(at && file.endsWith(".vn") && at) });
    },
    cursor: (line) => {
      const { project, file, scene, step } = get();
      const at = file.endsWith(".vn") ? stepAt(project, file, line) : null;
      if (at && (at.scene !== scene || at.step !== step)) set(at);
    },
    play: async (from) => {
      await flush();
      set({ playing: from ?? {} });
    },
    stop: () => set({ playing: null }),

    addScene: (from) => {
      const { project, edit } = get();
      const { story } = project;
      const choice = from?.choice;
      const id = freeName("new_scene", Object.keys(story.scenes));
      const parent = from && story.scenes[from.scene];
      const last = Object.values(story.scenes).at(-1);
      // It goes in between, so what came after still does.
      const onward = choice === undefined ? parent?.go?.find((go) => !go.if)?.to : parent?.choices?.[choice]?.to;
      const scene: Scene = {
        name: "New scene",
        file: parent?.file ?? last?.file ?? "01-start",
        // It opens where the one before it was, which is right more often than not.
        steps: [...(parent?.steps.filter((step) => step.do === "place").slice(-1) ?? []), { do: "say", text: "..." }],
        ...(onward && { go: [{ to: onward }] }),
      };
      edit((draft) => {
        const entries = Object.entries(draft.scenes);
        const after = from ? entries.findIndex(([one]) => one === from.scene) + 1 : entries.length;
        entries.splice(after, 0, [id, scene]);
        draft.scenes = Object.fromEntries(entries);
        if (from) connect(draft.scenes[from.scene], id, from.choice);
      });
      get().select(id, scene.steps.length - 1);
    },
    removeScene: (id) => {
      const { project, edit, scene } = get();
      if (id === project.story.start) return;
      const before = Object.keys(project.story.scenes).find((one) => exits(project.story.scenes[one]).includes(id));
      edit((draft) => {
        delete draft.scenes[id];
        for (const other of Object.values(draft.scenes)) {
          if (other.go) other.go = other.go.filter((go) => go.to !== id);
          // A choice keeps its text and shows up as a problem until it gets a new scene.
          other.choices?.forEach((choice) => {
            if (choice.to === id) choice.to = "";
            choice.steps = choice.steps.filter((step) => step.do !== "later" || step.scene !== id);
          });
          other.steps = other.steps.filter((step) => step.do !== "later" || step.scene !== id);
        }
      });
      if (scene === id) get().select(before ?? get().project.story.start);
    },
    renameScene: (id, to) => {
      const { project, edit, step } = get();
      if (id === to || project.story.scenes[to]) return;
      edit((draft) => {
        draft.scenes = Object.fromEntries(Object.entries(draft.scenes).map(([one, scene]) => [one === id ? to : one, scene]));
        if (draft.start === id) draft.start = to;
        for (const scene of Object.values(draft.scenes)) {
          scene.go?.forEach((go) => go.to === id && (go.to = to));
          scene.choices?.forEach((choice) => choice.to === id && (choice.to = to));
          [...scene.steps, ...(scene.choices ?? []).flatMap((choice) => choice.steps)].forEach((step) => step.do === "later" && step.scene === id && (step.scene = to));
        }
      });
      get().select(to, step);
    },
    bring: async (file, content) => {
      const { path } = get();
      if (!path) return;
      await disk.write(path, file, content);
      const { files } = await disk.read(path);
      set(read(get().texts, files));
    },
    say: (message) => set({ message, error: null }),
    fail: (error) => set({ error: error instanceof Error ? error.message : String(error) }),
    clear: () => set({ error: null, message: null }),
  };
});

/** Opening a story, for whoever keeps the list of them. */
export async function openStory(path: string) {
  try {
    await useStudio.getState().open(path);
  } catch (error) {
    useStudio.getState().fail(error);
    forget(path);
  }
}

/** Makes a scene, or one of its choices, lead somewhere. */
export function connect(scene: Scene, to: string, choice?: number) {
  if (choice !== undefined) {
    if (scene.choices?.[choice]) scene.choices[choice].to = to;
    return;
  }
  if (scene.choices?.length) return;
  delete scene.ending;
  const open = scene.go?.find((go) => !go.if);
  if (open) open.to = to;
  else scene.go = [...(scene.go ?? []), { to }];
}

export function freeName(name: string, taken: string[], join = "_") {
  let free = name;
  for (let number = 2; taken.includes(free); number++) free = `${name}${join}${number}`;
  return free;
}

/** "A cat in a box!" as a name for a scene or a file: `a_cat_in_a_box`. */
export function slug(text: string, join = "_") {
  const words = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, join)
    .replace(new RegExp(`^${join}+|${join}+$`, "g"), "");
  return /^[a-z]/.test(words) ? words : words ? `n${join}${words}` : "";
}
