import { outcomes, writeOutcome } from "./games.ts";
import { advance, answer, choose, deadline, everyStep, everyTest, openChoices, runOut, start, waitingFor } from "./run.ts";
import type { Progress, Story, Turn, Value } from "./types.ts";

export interface Route {
  scene: string;
  title: string;
  /** What to pick, in order: the number of a choice, `late` for none in time, or what a game gave back, as `fish=3`. */
  picks: string[];
  /** What has to be left from an earlier time through the story. */
  kept: Record<string, Value>;
}

export interface Routes {
  /** The shortest way to each ending. */
  endings: Route[];
  /** Scenes someone can really get to, with the conditions counted in. */
  scenes: Set<string>;
  /** Endings the story runs into because an exit is missing. */
  loose: string[];
  /** False when the story has more states than the limit, so something may be missing. */
  complete: boolean;
}

/** More lines than the whole story and this many again, with nothing to decide, is a story that never ends. */
const FOREVER = 10_000;

/** What to pick for the time to run out. */
export const LATE = "late";

/** Plays every choice of a story, and again with what each ending leaves for the next time. */
export function explore(story: Story, limit = 20000): Routes {
  const routes: Routes = { endings: [], scenes: new Set(), loose: [], complete: true };
  const seen = new Set<string>();
  const memory = whatMatters(story);
  const keyOf = ({ scene, step, values, later, returnTo }: Progress) => JSON.stringify([scene, step, memory(values), later, returnTo]);
  const note = ({ progress, cues }: Turn) => {
    for (const cue of cues) if (cue.do === "enter") routes.scenes.add(cue.scene);
    return progress;
  };
  const long = everyStep(story).length + FOREVER;
  let left = limit * 50;
  const queue: { progress: Progress; picks: string[]; kept: Record<string, Value> }[] = [{ progress: note(start(story)), picks: [], kept: {} }];
  const again = new Set<string>([JSON.stringify(memory({}))]);

  for (let at = 0; at < queue.length; at++) {
    if (at >= limit || left <= 0) {
      routes.complete = false;
      break;
    }
    let { progress } = queue[at];
    const { picks, kept } = queue[at];

    const passed = new Set<string>();
    while (!progress.ended && !waitingFor(story, progress) && !openChoices(story, progress).length) {
      const key = keyOf(progress);
      // The story goes around in circles with nothing for the player to decide.
      if (passed.has(key)) break;
      if (passed.size > long || --left <= 0) {
        routes.complete = false;
        break;
      }
      passed.add(key);
      progress = note(advance(story, progress));
    }
    if (progress.ended) {
      const { scene, ended } = progress;
      if (!story.scenes[scene]?.ending) {
        if (!routes.loose.includes(scene)) routes.loose.push(scene);
      } else if (!routes.endings.some((ending) => ending.scene === scene)) routes.endings.push({ scene, title: ended.title, picks, kept });
      const stays = keptFrom(story, progress.values);
      const key = JSON.stringify(memory(stays));
      if (!again.has(key)) {
        again.add(key);
        queue.push({ progress: note(start(story, undefined, 0, stays)), picks: [], kept: stays });
      }
      continue;
    }
    const key = keyOf(progress);
    if (seen.has(key)) continue;
    seen.add(key);
    const stop = waitingFor(story, progress);
    if (stop) {
      const name = stop.do === "play" ? stop.value : stop.name;
      const results = outcomes(story, stop);
      for (const value of results) queue.push({ progress: note(answer(story, progress, value)), picks: [...picks, writeOutcome(name, value)], kept });
      if (!results.length) queue.push({ progress: note(answer(story, progress)), picks, kept });
      continue;
    }
    openChoices(story, progress).forEach((choice, index) =>
      queue.push({ progress: note(choose(story, progress, choice)), picks: [...picks, String(index + 1)], kept })
    );
    if (deadline(story, progress)) queue.push({ progress: note(runOut(story, progress)), picks: [...picks, LATE], kept });
  }
  return routes;
}

/** What survives the end of the story, when it is not how it started anyway. */
export const keptFrom = (story: Story, values: Record<string, Value>): Record<string, Value> =>
  Object.fromEntries(Object.entries(story.values).flatMap(([name, { keep, start: first }]) => (keep && name in values && values[name] !== first ? [[name, values[name]]] : [])));

/**
 * What the values still mean for the way ahead. One that nobody asks about means nothing, and
 * one that only grows means nothing new past the last number it is compared with. Without
 * this, a shop or a river to go back to would never run out of new states.
 */
function whatMatters(story: Story) {
  const limits = new Map<string, { least: number; most: number; up: boolean; down: boolean }>();
  for (const { name, value } of everyTest(story)) {
    const { least = Infinity, most = -Infinity } = limits.get(name) ?? {};
    limits.set(name, { least: Math.min(least, Number(value)), most: Math.max(most, Number(value)), up: false, down: false });
  }
  for (const step of everyStep(story)) {
    const limit = step.do === "set" && step.how !== "=" && limits.get(step.name);
    if (limit) limit[(step.how === "+") === (Number(step.value) >= 0) ? "up" : "down"] = true;
  }
  return (values: Record<string, Value>) =>
    [...limits].map(([name, { least, most, up, down }]) => {
      const value = values[name];
      if (typeof value !== "number") return value;
      return Math.max(up ? -Infinity : least - 1, Math.min(down ? Infinity : most + 1, value));
    });
}
