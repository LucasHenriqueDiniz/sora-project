import { BUILT_IN } from "./games.ts";
import { findFace, moodOf } from "./moods.ts";
import { defaultFace, type Project } from "./project.ts";
import { everyStep } from "./run.ts";
import { PLAIN } from "./standin.ts";
import type { Library } from "./types.ts";

/** The art and sound of a story: what it has, what nobody uses, and what still has to be made. */

export type Folder = "places" | "people" | "items" | "games" | "videos" | "music" | "sounds" | "voices";

export interface Piece {
  folder: Folder;
  /** Where the file is, or will be, without its ending: `places/street`, `people/rin/happy`. */
  path: string;
  /** Not there while nobody made it. */
  file?: string;
  /** What it should be, from `wanted`. */
  about?: string;
  /** How many times the story asks for it. */
  uses: number;
  /** The engine shows this feeling with a mark, or with the 3D body. A picture would only be better. */
  spare?: boolean;
}

export function listArt({ story, library }: Pick<Project, "story" | "library">): Piece[] {
  const uses = new Map<string, number>();
  const use = (path: string) => uses.set(path, (uses.get(path) ?? 0) + 1);
  const face = (who: string, name?: string) => use(`people/${who}/${findFace(library.people[who], name) ?? name ?? defaultFace(library.people[who]) ?? "neutral"}`);
  if (story.cover) use(`places/${story.cover}`);
  if (story.theme) use(`music/${story.theme}`);
  for (const [name, { who, show }] of Object.entries(story.values)) {
    if (who) face(who);
    if (show === "item") use(`items/${name}`);
  }
  for (const scene of Object.values(story.scenes)) for (const who of (scene.choices ?? []).flatMap((choice) => choice.spot?.who ?? [])) face(who);
  const steps = everyStep(story);
  const shown = new Set(steps.flatMap((step) => (step.do === "show" ? step.who : [])));
  // The player can go through a whole story without being seen, and then nobody misses their picture.
  const unseen = (who: string) => story.people[who]?.you && !library.people[who] && !shown.has(who);
  for (const step of steps) {
    if (step.do === "place") use(`places/${step.place}`);
    if (step.do === "music" && step.name) use(`music/${step.name}`);
    if (step.do === "sound") use(`sounds/${step.name}`);
    if (step.do === "play") use(`${library.videos[step.game] || story.wanted?.[`videos/${step.game}`] ? "videos" : "games"}/${step.game}`);
    if (step.do === "show") face(step.who, step.face);
    if (step.do === "say" && step.who && step.face && !unseen(step.who)) face(step.who, step.face);
    if (step.do === "say" && step.voice) use(`voices/${step.voice}`);
  }

  const files = new Map<string, string>();
  for (const folder of ["places", "items", "games", "videos", "music", "sounds", "voices"] as const) for (const [name, file] of Object.entries(library[folder])) files.set(`${folder}/${name}`, file);
  for (const [who, faces] of Object.entries(library.people)) for (const [name, file] of Object.entries(faces)) files.set(`people/${who}/${name}`, file);

  const wanted = story.wanted ?? {};
  // Someone who feels something needs at least their usual picture.
  const usual = [...new Set([...uses.keys(), ...Object.keys(wanted)].flatMap((path) => /^people\/([^/]+)/.exec(path)?.[1] ?? []))]
    .filter((who) => !library.people[who] && !library.models[who])
    .map((who) => `people/${who}/neutral`);
  const asked = Object.keys(wanted).filter((path) => !/^people\/[^/]+$/.test(path));

  return [...new Set([...files.keys(), ...usual, ...uses.keys(), ...asked])]
    .filter((path) => files.has(path) || !(Object.hasOwn(PLAIN, path.replace("places/", "")) || Object.hasOwn(BUILT_IN, path.replace("games/", ""))))
    .map((path) => {
      const [folder, who, name] = path.split("/") as [Folder, string, string | undefined];
      const about = [/^people\/[^/]+/.exec(path)?.[0] ?? "", path].map((one) => wanted[one]).filter(Boolean).join(" ");
      const spare = folder === "people" && !usual.includes(path) && !asked.includes(path) && Boolean(library.models[who] || moodOf(name));
      return { folder, path, ...(files.has(path) && { file: files.get(path) }), ...(about && { about }), uses: uses.get(path) ?? 0, ...(spare && !files.has(path) && { spare }) };
    });
}

/** What the story asks for and nobody made yet. */
export const toMake = (project: Pick<Project, "story" | "library">) => listArt(project).filter((piece) => !piece.file && !piece.spare);
