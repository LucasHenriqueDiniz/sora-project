import { artOf } from "./games.ts";
import { facePath, type Project } from "./project.ts";
import type { Library, Story, Value } from "./types.ts";

/**
 * Puts a whole game in one web page: the engine, the story and its art. Whoever gets the
 * file opens it, with no server and nothing to install. The editor and the command line both use this.
 */

/** Where the page keeps the story. The engine looks for it when it opens: engine/lib/bundle.ts. */
export const GAME = "sora-game";
/** Each file of the story is in an element of its own, with its path here. The engine opens one when the story gets to it. */
export const FILE = "data-file";
/** And the 3D part of the engine, when someone in the story needs it: engine/lib/body.ts. */
export const BODY = "sora-body";

export const TYPES: Record<string, string> = {
  webp: "image/webp",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  mp4: "video/mp4",
  webm: "video/webm",
  html: "text/html",
  vrm: "model/gltf-binary",
  mp3: "audio/mpeg",
  ogg: "audio/ogg",
  wav: "audio/wav",
  m4a: "audio/mp4",
  ttf: "font/ttf",
  ico: "image/x-icon",
};

/** The file behind a path such as `places/street` or `people/rin/happy`. */
export function fileAt(library: Library, path: string): string | undefined {
  const [folder, name, face] = path.split("/");
  if (folder === "people") return facePath(library, name, face);
  return ["places", "items", "music", "sounds", "voices"].includes(folder) ? library[folder as "places"][name] : undefined;
}

/** The art and sound a story really uses, so the rest stays out of the game. `games` has the page of each one, by its path. */
export function usedFiles(story: Story, library: Library, games: Record<string, string> = {}): string[] {
  const found = new Set<string | undefined>([library.places[story.cover ?? ""], library.music[story.theme ?? ""]]);
  const people = new Set(Object.values(story.values).map((value) => value.who));
  for (const [name, { show }] of Object.entries(story.values)) if (show === "item") found.add(library.items[name]);
  for (const scene of Object.values(story.scenes)) {
    for (const who of (scene.choices ?? []).flatMap((choice) => choice.spot?.who ?? [])) people.add(who);
    for (const step of [...scene.steps, ...(scene.choices ?? []).flatMap((choice) => choice.steps)]) {
      if (step.do === "place") found.add(library.places[step.place]);
      if (step.do === "music") found.add(library.music[step.name]);
      if (step.do === "sound") found.add(library.sounds[step.name]);
      if (step.do === "play") found.add(library.videos[step.game]);
      if (step.do === "play" && library.games[step.game]) {
        found.add(library.games[step.game]);
        for (const path of artOf(games[library.games[step.game]] ?? "")) found.add(fileAt(library, path));
      }
      if (step.do === "chat") people.add(step.name);
      if (step.do === "show" || step.do === "say") people.add(step.who);
      if (step.do === "say") found.add(library.voices[step.voice ?? ""]);
    }
  }
  // Every face of who is in it: the menus pick some of them on their own.
  for (const who of people) {
    for (const file of Object.values(library.people[who ?? ""] ?? {})) for (const one of [file, ...Object.values(library.moving[file] ?? {})]) found.add(one);
    found.add(library.models[who ?? ""]);
  }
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

/** No browser takes a longer page. In base64, three letters of a file become four. */
const LONGEST = 500e6;

/** A line of the story to open at, for a picture of the game or a test. */
export interface At {
  scene: string;
  step?: number;
  values?: Record<string, Value>;
}

/** `fromPlayer` reads the built engine by its address in the page, and `fromStory` a file of the story by its path. */
export async function buildGame({ story, library }: Pick<Project, "story" | "library">, fromPlayer: Read, fromStory: Read, at?: At): Promise<string> {
  const text = async (address: string) => new TextDecoder().decode(await fromPlayer(address));
  let page = await text("/player/index.html");
  const tag = /<script src="([^"]+)" defer><\/script>/.exec(page);
  if (!tag) throw new Error("The built engine does not look right. Build it again with npm run build:player.");

  let script = await text(tag[1]);
  const packed = [...new Set([...script.matchAll(/"(\/player\/assets\/[^"]+)"/g)].map((match) => match[1]))];
  for (const address of packed) script = script.replaceAll(`"${address}"`, `"${await inline(address, fromPlayer)}"`);

  const games: Record<string, string> = {};
  for (const file of Object.values(library.games)) games[file] = new TextDecoder().decode(await fromStory(file));
  const used = usedFiles(story, library, games);
  const files: string[] = [];
  let long = script.length;
  for (const file of used) {
    const one = await inline(file, fromStory);
    long += one.length;
    if (long > LONGEST) throw new Error(`The art and the sound of this story are more than the ${Math.round((LONGEST * 0.75) / 1e6)} MB that fit in one page. Save the pictures as webp and the music as mp3 to make them lighter.`);
    files.push(`<script type="text/plain" ${FILE}="${file}">${one}</script>`);
  }
  // A < inside the data could close the tag it sits in.
  const data = JSON.stringify({ story, library, at }).replaceAll("<", "\\u003c");
  const body = used.some((file) => file.endsWith(".vrm")) ? `<script type="text/plain" id="${BODY}">${closed(await text("/player/body.js"))}</script>\n  ` : "";
  const title = story.title.replaceAll("&", "&amp;").replaceAll("<", "&lt;");

  const icon = /<link rel="shortcut icon" href="([^"]+)"/.exec(page)?.[1];
  if (icon) page = page.replace(icon, await inline(icon, fromPlayer));
  // Functions, because a $ in a plain replacement means something else.
  return page
    .replace(/<html lang="[^"]*"/, () => `<html lang="${(story.language ?? "en").replace(/[^\w-]/g, "")}"`)
    .replace(/<title>.*?<\/title>/, () => `<title>${title}</title>`)
    .replace('<div id="root"></div>', () => `<div id="root">${waiting(title, files.length)}</div>`)
    .replace(tag[0], () => `<script type="application/json" id="${GAME}">${data}</script>\n  ${files.join("\n  ")}\n  ${body}<script>${closed(script)}</script>`);
}

/** What shows while a long game comes from the internet: its name, and how much of it is there. The engine takes its place. */
const waiting = (title: string, many: number) =>
  `<div id="wait"><b>${title}</b><p><i></i></p></div><style>#wait{margin:auto;width:min(320px,70%);text-align:center;color:#fff3e6;font:600 26px Georgia,serif;animation:wait 0s .6s both}#wait p{height:6px;border-radius:3px;background:#35295c;overflow:hidden}#wait i{display:block;height:100%;background:#ff9b73;transform-origin:0;transform:scaleX(0);transition:transform .3s}@keyframes wait{from{opacity:0}}</style><script>(function look(){var bar=document.querySelector("#wait i");if(!bar)return;bar.style.transform="scaleX("+document.querySelectorAll("[${FILE}]").length/${Math.max(1, many)}+")";setTimeout(look,200)})()</script>`;

/** Code that cannot close the tag it sits in. */
const closed = (code: string) => code.replace(/<(?=\/script|!--)/gi, "\\x3c");

async function inline(address: string, read: Read): Promise<string> {
  const bytes = await read(address);
  let letters = "";
  // In pieces: a call takes only so many arguments.
  for (let at = 0; at < bytes.length; at += 0x8000) letters += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  return `data:${TYPES[address.split(".").pop()!.toLowerCase()] ?? "application/octet-stream"};base64,${btoa(letters)}`;
}
