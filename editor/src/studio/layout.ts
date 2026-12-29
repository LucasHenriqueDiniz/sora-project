import type { Scene, Story } from "@engine/lib/story/types";
import { exits } from "@engine/lib/story/check";

export const NODE_WIDTH = 230;
const COLUMN = NODE_WIDTH + 110;
const GAP = 36;
const PER_ROW = 6;

/** About how tall a scene is drawn, so the columns do not overlap. */
const height = (scene: Scene) => 178 + (scene.choices?.length ?? 0) * 31 + ((scene.next?.length ?? 0) > 1 ? 24 : 0);

/** Puts each scene to the right of the ones that lead to it, in the order the story reaches them. */
export function arrange(story: Story): Record<string, { x: number; y: number }> {
  const column: Record<string, number> = {};
  const visit = (id: string, depth: number, path: Set<string>) => {
    if (!story.scenes[id] || path.has(id) || (column[id] ?? -1) >= depth) return;
    column[id] = depth;
    const deeper = new Set(path).add(id);
    for (const to of exits(story.scenes[id])) visit(to, depth + 1, deeper);
  };
  visit(story.start, 0, new Set());

  const last = Math.max(0, ...Object.values(column));
  const columns: string[][] = [];
  for (const id of Object.keys(story.scenes)) {
    // Scenes nothing leads to wait in a column of their own at the end.
    const at = column[id] ?? last + 1;
    (columns[at] ??= []).push(id);
  }

  // Like lines on a page: a long story would otherwise be a strip too thin to see.
  const places: Record<string, { x: number; y: number }> = {};
  const tall = columns.map((ids) => ids.reduce((sum, id) => sum + height(story.scenes[id]) + GAP, -GAP));
  let top = 0;
  for (let row = 0; row < columns.length; row += PER_ROW) {
    const rowHeight = Math.max(...tall.slice(row, row + PER_ROW));
    columns.slice(row, row + PER_ROW).forEach((ids, x) => {
      let y = top + (rowHeight - tall[row + x]) / 2;
      for (const id of ids) {
        places[id] = { x: x * COLUMN, y: Math.round(y) };
        y += height(story.scenes[id]) + GAP;
      }
    });
    top += rowHeight + GAP * 3;
  }
  return places;
}

/** Gives a place to the scenes that have none. A story with no places at all is arranged from scratch. */
export function placed(story: Story): Story {
  const missing = Object.values(story.scenes).some((scene) => !scene.position);
  if (!missing) return story;
  const places = arrange(story);
  return {
    ...story,
    scenes: Object.fromEntries(
      Object.entries(story.scenes).map(([id, scene]) => [id, { ...scene, position: scene.position ?? places[id] }])
    ),
  };
}
