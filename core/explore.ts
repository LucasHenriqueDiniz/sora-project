import { advance, choose, openChoices, start } from "./run.ts";
import type { Progress, Story, Turn } from "./types.ts";

export interface Routes {
  /** The shortest list of choices to each ending, counted from 1. */
  endings: { scene: string; title: string; picks: number[] }[];
  /** Scenes someone can really get to, with the conditions counted in. */
  scenes: Set<string>;
  /** Endings the story runs into because an exit is missing. */
  loose: string[];
  /** False when the story has more states than the limit, so something may be missing. */
  complete: boolean;
}

/** Plays every choice of a story. */
export function explore(story: Story, limit = 20000): Routes {
  const routes: Routes = { endings: [], scenes: new Set(), loose: [], complete: true };
  const seen = new Set<string>();
  const note = ({ progress, cues }: Turn) => {
    for (const cue of cues) if (cue.do === "enter") routes.scenes.add(cue.scene);
    return progress;
  };
  const queue: { progress: Progress; picks: number[] }[] = [{ progress: note(start(story)), picks: [] }];

  for (let at = 0; at < queue.length; at++) {
    if (at >= limit) {
      routes.complete = false;
      break;
    }
    let { progress } = queue[at];
    const { picks } = queue[at];

    const passed = new Set<string>();
    while (!progress.ended && !openChoices(story, progress).length) {
      const key = keyOf(progress);
      // The story goes around in circles with nothing for the player to decide.
      if (passed.has(key)) break;
      passed.add(key);
      progress = note(advance(story, progress));
    }
    if (progress.ended) {
      const { scene, ended } = progress;
      if (!story.scenes[scene]?.ending) {
        if (!routes.loose.includes(scene)) routes.loose.push(scene);
      } else if (!routes.endings.some((ending) => ending.scene === scene)) routes.endings.push({ scene, title: ended.title, picks });
      continue;
    }
    const key = keyOf(progress);
    if (seen.has(key)) continue;
    seen.add(key);
    openChoices(story, progress).forEach((choice, index) =>
      queue.push({ progress: note(choose(story, progress, choice)), picks: [...picks, index + 1] })
    );
  }
  return routes;
}

const keyOf = ({ scene, step, values, later, returnTo }: Progress) => JSON.stringify([scene, step, values, later, returnTo]);
