import fs from "node:fs";
import path from "node:path";
import { readProject, writeProject, type Project } from "./project.ts";
import type { Story } from "./types.ts";

/** Stories on the computer, for the command line and the editor's server. */

export const isText = (file: string) => file === "story.json" || /^scenes\/[^/]+\.vn$/.test(file);

/** Every file of a folder, with / between names whatever the system. */
export function listFiles(folder: string): string[] {
  return fs
    .readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(folder, path.join(entry.parentPath, entry.name)).split(path.sep).join("/"));
}

export function readTexts(folder: string, files = listFiles(folder)): Record<string, string> {
  return Object.fromEntries(files.filter(isText).map((file) => [file, fs.readFileSync(path.join(folder, file), "utf8")]));
}

export function loadProject(folder: string): Project & { texts: Record<string, string> } {
  const files = listFiles(folder);
  const texts = readTexts(folder, files);
  return { ...readProject(texts, files), texts };
}

/** Writes through a second file, so a crash in the middle never leaves half a script. */
export function writeSafely(file: string, content: string | Uint8Array) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const half = `${file}.writing`;
  fs.writeFileSync(half, content);
  fs.renameSync(half, file);
}

export function saveProject(folder: string, story: Story) {
  for (const [file, text] of Object.entries(writeProject(story))) writeSafely(path.join(folder, file), text);
}
