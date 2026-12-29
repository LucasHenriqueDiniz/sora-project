import type { Scene, Story } from "./types";

export interface Library {
  backgrounds: Record<string, { label: string; file: string }>;
  characters: Record<string, { name: string; emotions: Record<string, string> }>;
  music: Record<string, { label: string; file: string }>;
  sounds: Record<string, { label: string; file: string }>;
  voices: Record<string, { label: string; file: string }>;
}

export interface Problem {
  scene?: string;
  message: string;
}

/** Every scene that can follow this one. */
export function exits(scene: Scene): string[] {
  return [
    ...(scene.next ?? []).map((branch) => branch.to),
    ...(scene.choices ?? []).map((choice) => choice.to),
    ...[scene.effects, ...(scene.choices ?? []).map((choice) => choice.effects)].flatMap((effects) =>
      effects?.later ? [effects.later.scene] : []
    ),
  ];
}

/** What would go wrong when someone plays this story. An empty list means it plays to an ending. */
export function check(story: Story, library: Library): Problem[] {
  const problems: Problem[] = [];
  if (!story.scenes[story.start]) problems.push({ message: "The story has no first scene." });

  const reached = new Set<string>();
  const queue = [story.start];
  while (queue.length) {
    const id = queue.pop()!;
    if (reached.has(id) || !story.scenes[id]) continue;
    reached.add(id);
    queue.push(...exits(story.scenes[id]));
  }

  for (const [id, scene] of Object.entries(story.scenes)) {
    const say = (message: string) => problems.push({ scene: id, message: `“${scene.name}” ${message}` });

    if (!reached.has(id)) say("is never reached.");
    if (!scene.lines.length && !scene.next?.length && !scene.choices?.length && !scene.ending) say("is empty.");
    if (scene.lines.some((line) => !line.text.trim())) say("has a line with no text.");
    if (scene.choices?.some((choice) => !choice.text.trim())) say("has a choice with no text.");
    if (exits(scene).some((to) => !story.scenes[to])) say("leads to a scene that does not exist.");
    const conditions = [...scene.lines, ...(scene.next ?? [])].map((part) => part.if);
    const effects = [scene.effects, ...(scene.choices ?? []).map((choice) => choice.effects)];
    if (conditions.some((condition) => condition?.kind === "flag" && !condition.flag) || effects.some((effect) => "" in (effect?.flags ?? {}))) {
      say("has a fact with no name.");
    }
    if (!library.backgrounds[scene.background]) say("has no background.");
    for (const character of scene.characters ?? []) {
      if (!library.characters[character.id]) say(`shows someone unknown: ${character.id}.`);
    }
  }
  return problems;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Reads a story file. Throws a sentence a person can act on when it is not one. */
export function parseStory(text: string): Story {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (error) {
    throw new Error(`This is not valid JSON: ${(error as Error).message}`);
  }
  if (!isObject(data) || data.format !== 1) throw new Error('A story needs "format": 1.');
  if (typeof data.title !== "string") throw new Error('A story needs a "title".');
  if (typeof data.start !== "string") throw new Error('A story needs a "start" scene.');
  if (!isObject(data.scenes)) throw new Error('A story needs "scenes".');
  for (const [id, scene] of Object.entries(data.scenes)) {
    if (!isObject(scene)) throw new Error(`Scene "${id}" is not an object.`);
    if (typeof scene.name !== "string") throw new Error(`Scene "${id}" needs a "name".`);
    if (typeof scene.background !== "string") throw new Error(`Scene "${id}" needs a "background".`);
    if (!Array.isArray(scene.lines) || scene.lines.some((line) => !isObject(line) || typeof line.text !== "string")) {
      throw new Error(`Scene "${id}" needs "lines", each with a "text".`);
    }
    for (const list of ["characters", "choices", "next"] as const) {
      const value = scene[list];
      if (value !== undefined && (!Array.isArray(value) || value.some((item) => !isObject(item)))) {
        throw new Error(`"${list}" in scene "${id}" has to be a list.`);
      }
    }
    const targets = [...((scene.choices as unknown[]) ?? []), ...((scene.next as unknown[]) ?? [])];
    if (targets.some((item) => typeof (item as { to?: unknown }).to !== "string")) {
      throw new Error(`Every choice and exit in scene "${id}" needs a "to".`);
    }
  }
  return data as unknown as Story;
}
