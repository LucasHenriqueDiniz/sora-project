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
  return Object.fromEntries(files.filter(isText).map((file) => [file, readText(path.join(folder, file))]));
}

/** Text as people and programs save it on Windows too, where `>` writes UTF-16. */
function readText(file: string): string {
  const bytes = fs.readFileSync(file);
  const kind = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : "utf-8";
  return new TextDecoder(kind).decode(bytes);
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

/** Never takes the place of a file that is there: the second one becomes `Name (2).html`. */
export function writeBeside(folder: string, name: string, content: string): string {
  fs.mkdirSync(folder, { recursive: true });
  const { name: title, ext } = path.parse(name);
  let file = path.join(folder, name);
  for (let number = 2; fs.existsSync(file); number++) file = path.join(folder, `${title} (${number})${ext}`);
  writeSafely(file, content);
  return file;
}

export function saveProject(folder: string, story: Story) {
  for (const [file, text] of Object.entries(writeProject(story))) writeSafely(path.join(folder, file), text);
}
