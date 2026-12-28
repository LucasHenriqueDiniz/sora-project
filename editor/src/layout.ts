import { exits } from "@core/check.ts";
import type { Scene, Story } from "@core/types.ts";

/** Places the scenes on the map: the story reads from left to right, and nobody has to tidy it up. */

export const NODE_WIDTH = 230;
const COLUMN = NODE_WIDTH + 90;
const GAP = 28;

export const heightOf = (scene: Scene) => 154 + (scene.choices?.length ?? 0) * 30 + (scene.ending ? 30 : 0);

export function arrange(story: Story): Record<string, { x: number; y: number }> {
  const { scenes, start } = story;
  const depth = new Map<string, number>();
  const parents = new Map<string, string[]>();

  // The longest way to each scene, without going around in circles.
  const visit = (id: string, at: number, trail: Set<string>) => {
    if (!scenes[id] || trail.has(id) || (depth.get(id) ?? -1) >= at) return;
    depth.set(id, at);
    trail.add(id);
    for (const to of exits(scenes[id])) visit(to, at + 1, trail);
    trail.delete(id);
  };
  visit(start, 0, new Set());
  for (const id of Object.keys(scenes)) {
    for (const to of exits(scenes[id])) parents.set(to, [...(parents.get(to) ?? []), id]);
  }

  const columns: string[][] = [];
  for (const id of Object.keys(scenes)) if (depth.has(id)) (columns[depth.get(id)!] ??= []).push(id);

  const places: Record<string, { x: number; y: number }> = {};
  const middle = (id: string) => places[id].y + heightOf(scenes[id]) / 2;
  let bottom = 0;
  columns.forEach((ids, column) => {
    const wish = new Map(
      ids.map((id) => {
        const before = (parents.get(id) ?? []).filter((parent) => places[parent]);
        return [id, before.length ? before.reduce((sum, parent) => sum + middle(parent), 0) / before.length : 0];
      })
    );
    ids.sort((a, b) => wish.get(a)! - wish.get(b)!);
    const total = ids.reduce((sum, id) => sum + heightOf(scenes[id]) + GAP, -GAP);
    let y = ids.reduce((sum, id) => sum + wish.get(id)!, 0) / ids.length - total / 2;
    for (const id of ids) {
      places[id] = { x: column * COLUMN, y: Math.round(y) };
      y += heightOf(scenes[id]) + GAP;
      bottom = Math.max(bottom, y);
    }
  });

  // Scenes nobody reaches wait in a row underneath.
  Object.keys(scenes)
    .filter((id) => !places[id])
    .forEach((id, index) => (places[id] = { x: index * COLUMN, y: bottom + 80 }));
  return places;
}
