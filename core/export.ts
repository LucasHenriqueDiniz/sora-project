import type { Project } from "./project.ts";
import type { Library, Story } from "./types.ts";

/**
 * Puts a whole game in one web page: the engine, the story and its art. Whoever gets the
 * file opens it, with no server and nothing to install. The editor and the command line both use this.
 */

/** Where the page keeps the story. The engine looks for it when it opens: engine/lib/bundle.ts. */
export const GAME = "sora-game";

const TYPES: Record<string, string> = {
  webp: "image/webp",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  mp3: "audio/mpeg",
  ogg: "audio/ogg",
  wav: "audio/wav",
  m4a: "audio/mp4",
  ttf: "font/ttf",
  ico: "image/x-icon",
};

/** The art and sound a story really uses, so the rest stays out of the game. */
export function usedFiles(story: Story, library: Library): string[] {
  const found = new Set<string | undefined>([library.places[story.cover ?? ""], library.music[story.theme ?? ""]]);
  const people = new Set(Object.values(story.values).map((value) => value.who));
  for (const scene of Object.values(story.scenes)) {
    for (const step of [...scene.steps, ...(scene.choices ?? []).flatMap((choice) => choice.steps)]) {
      if (step.do === "place") found.add(library.places[step.place]);
      if (step.do === "music") found.add(library.music[step.name]);
      if (step.do === "sound") found.add(library.sounds[step.name]);
      if (step.do === "show" || step.do === "say") people.add(step.who);
      if (step.do === "say") found.add(library.voices[step.voice ?? ""]);
    }
  }
  // Every face of who is in it: the menus pick some of them on their own.
  for (const who of people) Object.values(library.people[who ?? ""] ?? {}).forEach((file) => found.add(file));
  return [...found].filter((file): file is string => file !== undefined);
}

/** The title as the name of a file, on any system. */
export const gameName = (title: string) =>
  `${
    title
      .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, " ")
      .replace(/\s+/g, " ")
      .replace(/^[ .]+|[ .]+$/g, "")
      .slice(0, 80) || "Game"
  }.html`;

type Read = (address: string) => Promise<Uint8Array>;

/** `fromPlayer` reads the built engine by its address in the page, and `fromStory` a file of the story by its path. */
export async function buildGame({ story, library }: Pick<Project, "story" | "library">, fromPlayer: Read, fromStory: Read): Promise<string> {
  const text = async (address: string) => new TextDecoder().decode(await fromPlayer(address));
  let page = await text("/player/index.html");
  const tag = /<script src="([^"]+)" defer><\/script>/.exec(page);
  if (!tag) throw new Error("The built engine does not look right. Build it again with npm run build:player.");

  let script = await text(tag[1]);
  const packed = [...new Set([...script.matchAll(/"(\/player\/assets\/[^"]+)"/g)].map((match) => match[1]))];
  for (const address of packed) script = script.replaceAll(`"${address}"`, `"${await inline(address, fromPlayer)}"`);

  const files: Record<string, string> = {};
  for (const file of usedFiles(story, library)) files[file] = await inline(file, fromStory);
  // A < inside the data could close the tag it sits in.
  const data = JSON.stringify({ story, library, files }).replaceAll("<", "\\u003c");

  const icon = /<link rel="shortcut icon" href="([^"]+)"/.exec(page)?.[1];
  if (icon) page = page.replace(icon, await inline(icon, fromPlayer));
  // Functions, because a $ in a plain replacement means something else.
  return page
    .replace(/<title>.*?<\/title>/, () => `<title>${story.title.replaceAll("&", "&amp;").replaceAll("<", "&lt;")}</title>`)
    .replace(tag[0], () => `<script type="application/json" id="${GAME}">${data}</script>\n  <script>${script.replace(/<(?=\/script|!--)/gi, "\\x3c")}</script>`);
}

async function inline(address: string, read: Read): Promise<string> {
  const bytes = await read(address);
  let letters = "";
  // In pieces: a call takes only so many arguments.
  for (let at = 0; at < bytes.length; at += 0x8000) letters += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  return `data:${TYPES[address.split(".").pop()!.toLowerCase()] ?? "application/octet-stream"};base64,${btoa(letters)}`;
}
