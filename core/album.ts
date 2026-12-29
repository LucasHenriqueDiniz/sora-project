import { exits } from "./check.ts";
import { currentLine, everyStep, fill, frames, isStop, pose, styled } from "./run.ts";
import { PLAIN } from "./standin.ts";
import type { Progress, Scene, Stage, Story } from "./types.ts";

/**
 * What a player has come across: the places and songs of the album, the people and words of
 * the notes, and the scenes of the way they took. A story gets all of it without asking.
 */

export interface Finds {
  places: string[];
  music: string[];
  endings: string[];
}

/** All there is to find in a story, in the order it shows up. */
export function toFind(story: Story): Finds {
  const scenes = Object.values(story.scenes);
  const end = (scene: Scene) => (scene.choices ? [scene.steps.reduce((stage, step) => pose(stage, step, story.people), { place: null, people: [] } as Stage)] : []);
  const seen = scenes.flatMap((scene) => [...frames(scene, story.people).map(({ stage }) => stage), ...end(scene)]);
  return {
    places: [...new Set(seen.flatMap(({ place }) => place ?? []))].filter((place) => !Object.hasOwn(PLAIN, place)),
    music: [...new Set(everyStep(story).flatMap((step) => (step.do === "music" && step.name ? step.name : [])))],
    endings: [...new Set(scenes.flatMap(({ ending }) => ending?.title ?? []))],
  };
}

/** What this moment has in it, by path: `places/street`, `music/calm`, `people/rin`, `words/VRM`. */
export function foundAt(story: Story, progress: Progress): string[] {
  const { stage, music, values } = progress;
  const line = currentLine(story, progress);
  const words = line ? styled(fill(line.text, values), Object.keys(story.words ?? {})) : [];
  return [
    ...(stage.place ? [`places/${stage.place}`] : []),
    ...(music ? [`music/${music}`] : []),
    ...[...stage.people.map(({ who }) => who), ...(line?.who ? [line.who] : [])].map((who) => `people/${who}`),
    ...words.flatMap(({ word }) => (word ? `words/${word}` : [])),
  ];
}

/** Where a scene begins. */
export function placeOf(scene: Scene | undefined): string | undefined {
  for (const step of scene?.steps ?? []) if (step.do === "place") return step.place;
}

/** A scene with nothing to see, that only decides where to go. */
const isSilent = (scene: Scene) => !scene.choices?.length && !scene.ending && !scene.steps.some(isStop);

/** The name of a scene the player has not been to. */
export const UNKNOWN = "?";

/**
 * What a player can see of the flow of a story: the scenes they have `been` to and, right
 * after each one, a blank for every scene they missed. What comes after those stays a secret,
 * and so does the chapter or the time where they are. Silent scenes are not there: the ones
 * they lead to are.
 */
export function travelled(story: Story, been: (id: string) => boolean): Story {
  const onward = (id: string, passed: Set<string>): string[] => {
    const scene = story.scenes[id];
    if (!scene || passed.has(id)) return [];
    passed.add(id);
    return isSilent(scene) ? exits(scene).flatMap((next) => onward(next, passed)) : [id];
  };
  const all = Object.entries(story.scenes);
  const scenes: Story["scenes"] = {};
  let chapter: string | undefined;
  for (const [id, scene] of all) {
    chapter = scene.chapter ?? chapter;
    if (!been(id)) continue;
    const next = [...new Set(exits(scene).flatMap((to) => onward(to, new Set())))];
    const here = { file: scene.file, steps: [], ...(chapter && { chapter }), ...(scene.timeline && { timeline: scene.timeline }) };
    scenes[id] = { ...here, name: scene.name, ...(next.length && { go: next.map((to) => ({ to })) }) };
    for (const to of next) if (!been(to)) scenes[to] ??= { ...here, name: UNKNOWN };
  }
  return { ...story, start: Object.keys(scenes)[0] ?? story.start, scenes };
}
