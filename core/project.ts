import { findFace } from "./moods.ts";
import { isStop } from "./run.ts";
import { parseScript, suggest, writeScript } from "./script.ts";
import { SHOWS, type Library, type Marks, type Person, type Problem, type Settings, type Story, type ValueInfo } from "./types.ts";

/** Turns the files of a story's folder into a story, and back. Knows nothing about disks. */

export interface Project {
  story: Story;
  library: Library;
  marks: Record<string, Marks>;
  /** The line of story.json where each name shows up first. */
  lines: Record<string, number>;
  /** What could not be read. When there is any error here, the story is incomplete. */
  problems: Problem[];
}

export const PICTURES = ["webp", "png", "jpg", "jpeg", "gif"];
export const SOUNDS = ["mp3", "ogg", "wav", "m4a"];
export const VIDEOS = ["mp4", "webm"];
export const MODELS = ["vrm"];
export const FILE_ID = /^[A-Za-z][A-Za-z0-9_-]*$/;

/** Where each kind of file goes. The name of the file is the name used in the script. */
export const FOLDERS = {
  places: { kinds: PICTURES, example: "places/street.webp" },
  people: { kinds: [...PICTURES, ...MODELS], example: "people/rin/happy.webp" },
  items: { kinds: PICTURES, example: "items/old_key.webp" },
  games: { kinds: ["html"], example: "games/fishing.html" },
  videos: { kinds: VIDEOS, example: "videos/opening.mp4" },
  music: { kinds: SOUNDS, example: "music/jazzy.mp3" },
  sounds: { kinds: SOUNDS, example: "sounds/door-close.mp3" },
  voices: { kinds: SOUNDS, example: "voices/hello.mp3" },
} as const;

export const emptyLibrary = (): Library => ({ places: {}, people: {}, models: {}, moving: {}, items: {}, games: {}, videos: {}, music: {}, sounds: {}, voices: {} });

/** `texts` has story.json and the scripts. `files` has the paths of everything in the folder. */
export function readProject(texts: Record<string, string>, files: string[]): Project {
  const problems: Problem[] = [];
  const { library, problems: odd } = readLibrary(files);
  problems.push(...odd);

  for (const [file, text] of Object.entries(texts)) {
    const at = text.indexOf("\uFFFD");
    if (at >= 0) problems.push({ level: "error", file, line: lineAt(text, at), message: "The accents here are broken, because the file was not saved as UTF-8. Save it again as UTF-8." });
  }

  const lines = readLines(texts["story.json"] ?? "");
  const settings = readSettings(texts["story.json"], (name) => lines[name] ?? 1, problems);
  const story: Story = { ...settings, scenes: {} };
  const marks: Record<string, Marks> = {};
  for (const path of Object.keys(texts).filter((path) => /^scenes\/[^/]+\.vn$/.test(path)).sort()) {
    const script = parseScript(texts[path], path.slice("scenes/".length, -".vn".length));
    problems.push(...script.problems);
    for (const [id, scene] of Object.entries(script.scenes)) {
      if (story.scenes[id]) {
        problems.push({ level: "error", file: path, line: script.marks[id].scene, scene: id, message: `There is already a scene called ${id} in scenes/${story.scenes[id].file}.vn.` });
        continue;
      }
      story.scenes[id] = scene;
      marks[id] = script.marks[id];
    }
  }
  return { story, library, marks, lines, problems };
}

/** The text files of a story. Scenes keep their order inside each script. */
export function writeProject(story: Story): Record<string, string> {
  const { scenes, ...settings } = story;
  const scripts: Record<string, Story["scenes"]> = {};
  for (const [id, scene] of Object.entries(scenes)) (scripts[scene.file] ??= {})[id] = scene;
  return {
    "story.json": JSON.stringify(settings, null, 2) + "\n",
    ...Object.fromEntries(Object.entries(scripts).map(([file, group]) => [`scenes/${file}.vn`, writeScript(group)])),
  };
}

/** What story.json can have, to notice what is written in another way. */
const KEYS = {
  story: ["title", "author", "language", "start", "cover", "coverFocus", "theme", "people", "values", "words", "wanted", "credits"],
  person: ["name", "color", "you", "about"],
  value: ["start", "label", "about", "unit", "show", "who", "max", "from", "always", "keep"],
};
const isObject = (data: unknown): data is Record<string, unknown> => typeof data === "object" && data !== null && !Array.isArray(data);

function readSettings(raw: string | undefined, lineOf: (name: string) => number, problems: Problem[]): Settings {
  const blank: Settings = { title: "Untitled", start: "", people: {}, values: {} };
  const fail = (message: string, line = 1) => problems.push({ level: "error", file: "story.json", line, message });
  if (raw === undefined) {
    fail("There is no story.json in this folder.");
    return blank;
  }
  // Some editors on Windows put an invisible mark at the start of the file.
  const text = raw.replace(/^\uFEFF/, "");
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(text);
  } catch (error) {
    const at = /position (\d+)/.exec((error as Error).message);
    fail(`This is not valid JSON: ${(error as Error).message}`, at ? lineAt(text, Number(at[1])) : 1);
    return blank;
  }
  if (!isObject(data)) {
    fail("story.json has to be an object.");
    return blank;
  }

  const strange = (found: object, keys: string[], whose: string) => {
    for (const key of Object.keys(found)) {
      if (!keys.includes(key)) problems.push({ level: "warning", file: "story.json", line: lineOf(key), message: `Nothing reads "${key}" in ${whose}. ${suggest(key, keys)}` });
    }
  };
  /** A group such as `people`, with only the entries that can be used. */
  const group = <T,>(key: string, example: string, read: (name: string, found: unknown, line: number) => boolean): Record<string, T> => {
    const all = data[key] ?? {};
    if (!isObject(all)) {
      fail(`Write "${key}" like this: ${example}`, lineOf(key));
      return {};
    }
    return Object.fromEntries(Object.entries(all).filter(([name, found]) => read(name, found, lineOf(name)))) as Record<string, T>;
  };

  strange(data, KEYS.story, "story.json");
  if (typeof data.title !== "string") fail('The story needs a "title".');
  if (typeof data.start !== "string") fail('The story needs a "start": the name of its first scene.');
  const people = group<Person>("people", '{ "rin": { "name": "Rin" } }', (id, found, line) => {
    const person = isObject(found) ? found : {};
    strange(person, KEYS.person, id);
    if (typeof person.name !== "string") fail(`${id} needs a "name": { "name": "Rin" }`, line);
    return typeof person.name === "string";
  });
  const values = group<ValueInfo>("values", '{ "money": { "start": 0 } }', (name, found, line) => {
    const info = isObject(found) ? found : {};
    const kind = typeof info.start;
    strange(info, KEYS.value, name);
    if (!["number", "boolean", "string"].includes(kind)) {
      fail(`${name} needs a "start", such as { "start": 0 }`, line);
      return false;
    }
    const { show, who, max, from } = info;
    if (show !== undefined && !(SHOWS as readonly unknown[]).includes(show)) fail(`"show" of ${name} can be ${SHOWS.join(", ")}.`, line);
    else if (show && kind !== "number" && !(show === "item" && kind === "boolean")) fail(`${name} shows as ${show}, so it has to start as a number${show === "item" ? ", or as false" : ""}.`, line);
    if (show === "bar" && !(Number(max) > 0)) fail(`${name} is a bar, so it needs a "max": the number where it is full.`, line);
    if (show === "friend" && !Object.hasOwn(people, String(who))) fail(`${name} is a friendship, so it needs a "who": one of the names in "people".`, line);
    if (show === "date" && !/^\d{4}-\d\d-\d\d$/.test(String(from))) fail(`${name} is a date, so it needs a "from": the day it is at the start, such as "2026-07-30".`, line);
    if (info.always && !show) fail(`${name} is always on screen, so it needs a "show": ${SHOWS.join(", ")}.`, line);
    return true;
  });
  const words = group<string>("words", '{ "VRM": "What it means" }', (word, about, line) => {
    const right = Boolean(word.trim()) && typeof about === "string";
    if (!right) fail('Write "words" like this: { "VRM": "What it means" }', line);
    return right;
  });
  const wanted = group<string>("wanted", '{ "places/street": "A quiet street at dawn" }', (path, about, line) => {
    const right = WANTED.test(path) && typeof about === "string";
    if (!right) fail(`"wanted" has the path each file will have, without its ending, and what it should be: "places/street": "A quiet street at dawn"`, line);
    return right;
  });
  const credits = Array.isArray(data.credits) ? data.credits.filter((one) => isObject(one) && typeof one.what === "string" && typeof one.who === "string") : [];
  if (data.credits !== undefined && credits.length !== (data.credits as unknown[]).length) fail('Write "credits" like this: [{ "what": "Music", "who": "Someone" }]', lineOf("credits"));

  // Keeps the order the file has.
  return {
    ...data,
    title: typeof data.title === "string" ? data.title : blank.title,
    start: typeof data.start === "string" ? data.start : blank.start,
    people,
    values,
    ...(data.words !== undefined && { words }),
    ...(data.wanted !== undefined && { wanted }),
    ...(data.credits !== undefined && { credits }),
  };
}

const WANTED = /^((places|items|games|videos|music|sounds|voices)\/[A-Za-z][\w-]*|people\/[A-Za-z][\w-]*(\/[A-Za-z][\w-]*)?)$/;

const lineAt = (text: string, position: number) => text.slice(0, position).split("\n").length;

function readLines(text: string): Record<string, number> {
  const lines: Record<string, number> = {};
  text.split("\n").forEach((line, index) => {
    for (const [, name] of line.matchAll(/"([^"]+)"\s*:/g)) if (!Object.hasOwn(lines, name)) lines[name] = index + 1;
  });
  return lines;
}

function readLibrary(files: string[]) {
  const library = emptyLibrary();
  const problems: Problem[] = [];
  for (const path of [...files].sort()) {
    const parts = path.split("/");
    const folder = parts[0] as keyof typeof FOLDERS;
    if (!(folder in FOLDERS)) continue;
    const [, id, kind] = /^(.*)\.([^.]+)$/.exec(parts[parts.length - 1]) ?? [];
    if (!kind || !(FOLDERS[folder].kinds as readonly string[]).includes(kind.toLowerCase())) continue;
    const warn = (message: string) => problems.push({ level: "warning", file: path, line: 1, message });
    if (parts.length !== (folder === "people" ? 3 : 2)) {
      warn(`This file is not used. The engine looks for ${FOLDERS[folder].example}`);
    } else if (!FILE_ID.test(id) || (folder === "people" && !FILE_ID.test(parts[1]))) {
      warn("Name it with letters, numbers, - and _ only, so the script can call it.");
    } else if (folder === "people") {
      if (MODELS.includes(kind.toLowerCase())) library.models[parts[1]] = path;
      else (library.people[parts[1]] ??= {})[id] = path;
    } else library[folder][id] = path;
  }
  // `happy-talk` and `happy-blink` are not faces: they are `happy` in motion.
  for (const faces of Object.values(library.people)) {
    for (const [id, path] of Object.entries(faces)) {
      const [, face, part] = /^(.+)-(talk|blink)$/.exec(id) ?? [];
      if (!face || !faces[face]) continue;
      (library.moving[faces[face]] ??= {})[part as "talk" | "blink"] = path;
      delete faces[id];
    }
  }
  return { library, problems };
}

/** The step at a line of a script, to open the story right there. */
export function stepAt({ marks, story }: Pick<Project, "marks" | "story">, file: string, line: number): { scene: string; step: number } | null {
  const name = file.replace(/^scenes\//, "").replace(/\.vn$/, "");
  const [scene] = Object.keys(story.scenes)
    .filter((id) => story.scenes[id].file === name && marks[id]?.scene <= line)
    .sort((a, b) => marks[b].scene - marks[a].scene);
  if (!scene) return null;
  const { steps } = marks[scene];
  // A command belongs to the line that comes after it.
  const next = steps.findIndex((at, index) => at >= line && isStop(story.scenes[scene].steps[index]));
  const last = story.scenes[scene].steps.findLastIndex(isStop);
  return { scene, step: Math.max(0, next >= 0 ? next : last) };
}

/** The face someone has when the script names none. */
export const defaultFace = (faces: Record<string, string> | undefined) => (!faces ? undefined : "neutral" in faces ? "neutral" : Object.keys(faces)[0]);

/** The picture of someone, falling back to their usual face. */
export const facePath = (library: Library, who: string, face?: string) => {
  const faces = library.people[who];
  return faces && faces[findFace(faces, face) ?? defaultFace(faces) ?? ""];
};

/** What a new story says until someone writes it. */
export const FIRST_LINE = "Once upon a time...";

/** A story with one scene, which already plays. */
export const blankStory = (title: string, author = ""): Story => ({
  title,
  ...(author && { author }),
  start: "first_scene",
  people: {},
  values: {},
  scenes: {
    first_scene: { name: "First scene", file: "01-start", steps: [{ do: "place", place: "somewhere" }, { do: "say", text: FIRST_LINE }], ending: { title: "The End" } },
  },
});

/** Nobody has written anything in it yet. */
export function isBlank({ scenes }: Story): boolean {
  const [first, ...others] = Object.values(scenes);
  return !others.length && (!first || first.steps.some((step) => step.do === "say" && step.text === FIRST_LINE));
}
