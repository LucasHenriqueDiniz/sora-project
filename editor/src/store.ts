import { create } from "zustand";
import { check, exits } from "@core/check.ts";
import { setExit } from "@core/direct.ts";
import { exitsOf } from "@core/flow.ts";
import { follow, merge, relayout } from "@core/merge.ts";
import { blankStory, readProject, stepAt, writeProject, type Project } from "@core/project.ts";
import { humanize, parseScript, slug, writeScript } from "@core/script.ts";
import type { Problem, Scene, Story } from "@core/types.ts";
import { disk, forget, remember } from "./disk";

export type View = "flow" | "stage" | "art" | "script" | "story";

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
  /** The cards of the flow have every line, and not only pictures. */
  words: boolean;
  scene: string;
  /** One past the last step is the end of the scene, where it says what comes next. */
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
  /** Writes at once what still waits. Says if there was anything. */
  save: () => boolean;
  /** Changes a copy of the story, and rewrites only the scripts it touched. Says if it could. */
  edit: (change: (story: Story) => void, key?: string) => boolean;
  /** Types into a script. Edits with the same key in a row are undone together. */
  type: (file: string, text: string, key?: string) => void;
  undo: () => void;
  redo: () => void;
  select: (scene: string, step?: number) => void;
  setView: (view: View) => void;
  setWords: (words: boolean) => void;
  goTo: (file: string, line: number) => void;
  /** The cursor is on this line of the script on screen. */
  cursor: (line: number) => void;
  play: (from?: { scene: string; step: number }) => Promise<void>;
  stop: () => void;
  /** A new scene, at the end of the story or right after another one. `exit` is a key from `exitsOf`, and `called` a name some line already uses. */
  addScene: (from?: { scene: string; exit?: string; called?: string }) => void;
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

/** The texts in the folder, as they were the last time anyone looked. The ones on screen are these and what waits. */
let saved: Texts = {};
/** Files waiting to be written, a moment after the last change. */
const waiting = new Map<string, string>();
let timer: ReturnType<typeof setTimeout> | undefined;
let refused = false;
let turn: Promise<void> = Promise.resolve();

export const useStudio = create<Studio>((set, get) => {
  /** Reads the story again from its texts, keeping the selection where it still makes sense. */
  const read = (texts: Texts, files = get().files) => {
    const project = readProject(texts, Object.keys(files));
    const { scene, step } = get();
    const still = project.story.scenes[scene] ? scene : project.story.start;
    return { texts, files, project, problems: check(project), scene: still, step: Math.min(step, project.story.scenes[still]?.steps.length ?? 0) };
  };

  /** One thing at a time with the folder, in the order they were asked for. */
  const inTurn = (work: (path: string) => Promise<void>): Promise<void> => {
    const done = turn.then(async () => {
      const { path } = get();
      if (path !== null) await work(path);
    });
    turn = done.catch(() => {});
    return done;
  };

  /** Takes in what another program, or an AI, wrote in the folder. What still waits here stays too. */
  const meet = async (path: string) => {
    if (JSON.stringify(await disk.stamps(path)) === JSON.stringify(get().files)) return;
    const folder = await disk.read(path);
    const { texts, past, project, scene, step } = get();
    const next = { ...folder.texts };
    let clash = false;
    for (const [file, mine] of waiting) {
      const theirs = folder.texts[file];
      const both = theirs === undefined || theirs === saved[file] ? { text: mine, clash: false } : merge(file, saved[file] ?? "", mine, theirs);
      clash ||= both.clash;
      next[file] = both.text;
      if (both.text === theirs) waiting.delete(file);
      else waiting.set(file, both.text);
    }
    saved = folder.texts;
    const same = [...new Set([...Object.keys(texts), ...Object.keys(next)])].every((file) => (texts[file] ?? "") === (next[file] ?? ""));
    if (same && !clash) return set(read(texts, folder.files));

    const now = read(next, folder.files);
    // Someone may be typing in a line that now has others above it.
    const [before, after] = [project, now.project].map(({ story }) => story.scenes[scene]?.steps.map((one) => JSON.stringify(one)));
    lastKey = undefined;
    set({
      ...now,
      ...(before && after && { step: follow(before, after, step) }),
      past: [...past, texts, ...(clash ? [{ ...texts, ...folder.texts }] : [])].slice(-HISTORY),
      future: [],
      message: clash ? "Someone else changed the same lines. Yours stayed, and Undo shows theirs" : "Updated from the files on disk",
    });
  };

  const write = async (path: string) => {
    for (const [file, text] of [...waiting]) {
      await disk.write(path, file, text);
      saved = { ...saved, [file]: text };
      if (waiting.get(file) === text) waiting.delete(file);
    }
    if (refused) set({ error: null });
    refused = false;
  };

  const flush = async () => {
    clearTimeout(timer);
    timer = undefined;
    try {
      await inTurn(async (path) => {
        if (!waiting.size) return;
        await meet(path);
        await write(path);
      });
    } catch (error) {
      refused = true;
      get().fail(error);
    }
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

  /** Someone else may be writing in the same folder. What the disk refused before gets another try. */
  const watch = () =>
    void inTurn(async (path) => {
      await meet(path);
      if (refused) await write(path);
    })
      .catch(() => {})
      .then(() => setTimeout(watch, 1000));
  watch();

  return {
    path: null,
    texts: {},
    files: {},
    project: empty,
    problems: [],
    past: [],
    future: [],
    view: "flow",
    words: false,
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
      saved = texts;
      const broken = opened.problems.find((problem) => problem.level === "error" && opened.project.problems.includes(problem));
      lastKey = undefined;
      remember({ path, title: opened.project.story.title });
      const { start } = opened.project.story;
      set({
        ...opened,
        path,
        past: [],
        future: [],
        view: broken ? "script" : "flow",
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
      // There is nothing to look at from afar yet. It starts by writing.
      set({ view: "stage" });
    },
    close: async () => {
      await flush();
      if (!waiting.size) set({ path: null, playing: null, error: null, message: null });
    },
    save: () => {
      const some = waiting.size > 0;
      if (some) void flush();
      return some;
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
          return false;
        }
        const tidy = (text: string) => writeScript(parseScript(text, file).scenes);
        next[file] = after[file] && file.endsWith(".vn") ? relayout(texts[file] ?? "", before[file] ?? "", after[file], tidy) : after[file] ?? "";
      }
      change(next, key);
      return true;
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
    setWords: (words) => set({ words }),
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
      const { exit, called } = from ?? {};
      const parent = from && story.scenes[from.scene];
      // What the player picks to get there says what it is about.
      const picked = /^choice-(\d+)$/.exec(exit ?? "");
      const name = called ? humanize(called) : (picked && parent?.choices?.[Number(picked[1])]?.text.replaceAll('"', "'").trim()) || "New scene";
      const id = called && !story.scenes[called] ? called : freeName(slug(name).split("_").slice(0, 5).join("_") || "new_scene", Object.keys(story.scenes));
      const last = Object.values(story.scenes).at(-1);
      // It goes in between, so what came after still does.
      const before = parent && (exit ? exitsOf(parent).find((one) => one.key === exit) : { to: parent.go?.find((go) => !go.if)?.to });
      const onward = before?.to && story.scenes[before.to] ? before.to : undefined;
      const scene: Scene = {
        name,
        file: parent?.file ?? last?.file ?? "01-start",
        ...(parent?.timeline && { timeline: parent.timeline }),
        // It opens where the one before it was, which is right more often than not.
        steps: [...(parent?.steps.filter((step) => step.do === "place").slice(-1) ?? []), { do: "say", text: "" }],
        ...(onward && { go: [{ to: onward }] }),
      };
      edit((draft) => {
        const entries = Object.entries(draft.scenes);
        const after = from ? entries.findIndex(([one]) => one === from.scene) + 1 : entries.length;
        entries.splice(after, 0, [id, scene]);
        draft.scenes = Object.fromEntries(entries);
        if (from) setExit(draft.scenes[from.scene], id, exit);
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
          if (other.late?.to === id) delete other.late;
          // A choice keeps its text and shows up as a problem until it gets a new scene.
          other.choices?.forEach((choice) => {
            if (choice.to === id) choice.to = "";
            choice.steps = choice.steps.filter((step) => step.do !== "later" || step.scene !== id);
          });
          other.steps = other.steps.filter((step) => step.do !== "later" || step.scene !== id);
        }
      });
      if (scene === id) get().select(before ?? get().project.story.start);
      get().say(`${project.story.scenes[id].name} is gone. Undo brings it back`);
    },
    renameScene: (id, to) => {
      const { project, edit, step } = get();
      if (id === to || project.story.scenes[to]) return;
      edit((draft) => {
        draft.scenes = Object.fromEntries(Object.entries(draft.scenes).map(([one, scene]) => [one === id ? to : one, scene]));
        if (draft.start === id) draft.start = to;
        for (const scene of Object.values(draft.scenes)) {
          for (const way of [...(scene.go ?? []), ...(scene.choices ?? []), ...(scene.late ? [scene.late] : [])]) if (way.to === id) way.to = to;
          [...scene.steps, ...(scene.choices ?? []).flatMap((choice) => choice.steps)].forEach((step) => step.do === "later" && step.scene === id && (step.scene = to));
        }
      });
      get().select(to, step);
    },
    bring: (file, content) =>
      inTurn(async (path) => {
        await disk.write(path, file, content);
        await meet(path);
      }),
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

export function freeName(name: string, taken: string[], join = "_") {
  let free = name;
  for (let number = 2; taken.includes(free); number++) free = `${name}${join}${number}`;
  return free;
}
