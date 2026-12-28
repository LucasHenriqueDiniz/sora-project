import { parseScript, writeScript } from "./script.ts";
import type { Library, Marks, Problem, Settings, Story } from "./types.ts";

/** Turns the files of a story's folder into a story, and back. Knows nothing about disks. */

export interface Project {
  story: Story;
  library: Library;
  marks: Record<string, Marks>;
  /** What could not be read. When there is any error here, the story is incomplete. */
  problems: Problem[];
}

export const PICTURES = ["webp", "png", "jpg", "jpeg"];
export const SOUNDS = ["mp3", "ogg", "wav", "m4a"];
export const FILE_ID = /^[A-Za-z][A-Za-z0-9_-]*$/;

/** Where each kind of file goes. The name of the file is the name used in the script. */
export const FOLDERS = {
  places: { kinds: PICTURES, example: "places/street.webp" },
  people: { kinds: PICTURES, example: "people/rin/happy.webp" },
  music: { kinds: SOUNDS, example: "music/jazzy.mp3" },
  sounds: { kinds: SOUNDS, example: "sounds/door-close.mp3" },
  voices: { kinds: SOUNDS, example: "voices/hello.mp3" },
} as const;

/** `texts` has story.json and the scripts. `files` has the paths of everything in the folder. */
export function readProject(texts: Record<string, string>, files: string[]): Project {
  const problems: Problem[] = [];
  const { library, problems: odd } = readLibrary(files);
  problems.push(...odd);

  const settings = readSettings(texts["story.json"], problems);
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
  return { story, library, marks, problems };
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

function readSettings(text: string | undefined, problems: Problem[]): Settings {
  const blank: Settings = { title: "Untitled", start: "", people: {}, values: {} };
  const fail = (message: string, line = 1) => problems.push({ level: "error", file: "story.json", line, message });
  if (text === undefined) {
    fail("There is no story.json in this folder.");
    return blank;
  }
  let data: Partial<Settings>;
  try {
    data = JSON.parse(text);
  } catch (error) {
    const at = /position (\d+)/.exec((error as Error).message);
    fail(`This is not valid JSON: ${(error as Error).message}`, at ? text.slice(0, Number(at[1])).split("\n").length : 1);
    return blank;
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    fail("story.json has to be an object.");
    return blank;
  }
  if (typeof data.title !== "string") fail('The story needs a "title".');
  if (typeof data.start !== "string") fail('The story needs a "start": the name of its first scene.');
  for (const [id, person] of Object.entries(data.people ?? {})) {
    if (typeof person?.name !== "string") fail(`${id} needs a "name": { "name": "Rin" }`, lineOf(text, id));
  }
  for (const [name, info] of Object.entries(data.values ?? {})) {
    if (!["number", "boolean", "string"].includes(typeof info?.start)) fail(`${name} needs a "start", such as { "start": 0 }`, lineOf(text, name));
  }
  // Keeps the order the file has.
  return { ...data, title: data.title ?? blank.title, start: data.start ?? blank.start, people: data.people ?? {}, values: data.values ?? {} };
}

/** The line of story.json where a name is defined. */
export const lineOf = (text: string, key: string) => Math.max(1, text.split("\n").findIndex((line) => line.includes(`"${key}"`)) + 1);

function readLibrary(files: string[]) {
  const library: Library = { places: {}, people: {}, music: {}, sounds: {}, voices: {} };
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
      (library.people[parts[1]] ??= {})[id] = path;
    } else library[folder][id] = path;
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
  const next = steps.findIndex((at, index) => at >= line && story.scenes[scene].steps[index].do === "say");
  const last = story.scenes[scene].steps.findLastIndex((step) => step.do === "say");
  return { scene, step: Math.max(0, next >= 0 ? next : last) };
}

/** The face someone has when the script names none. */
export const defaultFace = (faces: Record<string, string> | undefined) => (!faces ? undefined : "neutral" in faces ? "neutral" : Object.keys(faces)[0]);

/** The picture of someone, falling back to their usual face. */
export const facePath = (library: Library, who: string, face?: string) => {
  const faces = library.people[who];
  return faces && (faces[face ?? ""] ?? faces[defaultFace(faces) ?? ""]);
};

/** A story with one scene, which already plays. */
export const blankStory = (title: string, author = ""): Story => ({
  title,
  ...(author && { author }),
  start: "first_scene",
  people: {},
  values: {},
  scenes: {
    first_scene: { name: "First scene", file: "01-start", steps: [{ do: "say", text: "Once upon a time..." }], ending: { title: "The End" } },
  },
});
