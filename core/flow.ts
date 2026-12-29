import { reachable } from "./check.ts";
import { humanize, writeCondition } from "./script.ts";
import type { Condition, Scene, Step, Story } from "./types.ts";

/**
 * Where each scene goes when a whole story is drawn as a flow. It reads like a page of a
 * comic: each chapter, and each timeline, is a band, and a long one goes on in the next
 * row. Inside a row the arrows go from left to right. A way to anywhere else is a name.
 */

export interface Exit {
  /** `choice-0`, `late`, `go-1`, `later-0`: what in the scene it comes from. */
  key: string;
  to: string;
  /** What the player picks, or what has to be true. The only way out of a scene has nothing to say. */
  text?: string;
  if?: Condition;
  /** It cuts in on its own, some lines later. */
  later?: boolean;
}

/** Every way out of a scene, from top to bottom. */
export function exitsOf(scene: Scene): Exit[] {
  const later = (steps: Step[], from: string) =>
    steps.flatMap((step, index): Exit[] =>
      step.do === "later" && step.lines !== undefined ? [{ key: `later-${from}${index}`, to: step.scene, text: `${step.lines} ${step.lines === 1 ? "line" : "lines"} later`, later: true }] : []
    );
  return [
    ...(scene.choices ?? []).flatMap((choice, index): Exit[] => [{ key: `choice-${index}`, to: choice.to, text: choice.text, if: choice.if }, ...later(choice.steps, `${index}-`)]),
    ...(scene.late ? [{ key: "late", to: scene.late.to, text: `Nobody picks in ${scene.late.seconds} s`, if: scene.late.if }] : []),
    ...(scene.go ?? []).map((go, index): Exit => {
      const text = go.if ? `If ${humanize(writeCondition(go.if)).toLowerCase()}` : index && "Otherwise";
      return { key: `go-${index}`, to: go.to, if: go.if, ...(text && { text }) };
    }),
    ...later(scene.steps, ""),
  ];
}

/** An exit as a card shows it: with an arrow, or with the name of where it goes. */
export type Way = Exit & { arrow: boolean };

export interface Card {
  id: string;
  x: number;
  y: number;
  height: number;
  row: number;
  /** Its exits in the order they are drawn. A plain one that has an arrow takes no room. */
  exits: (Way & { height: number })[];
}

/** How tall the parts of a card are. */
export interface Sizes {
  /** Everything but its exits. */
  body: (scene: Scene) => number;
  exit?: (exit: Way) => number;
}

export interface Arrow {
  from: string;
  key: string;
  to: string;
  /** The points it goes through, corner by corner. */
  points: [x: number, y: number][];
  later?: boolean;
}

export interface Row {
  /** Only the first row of a band says what it is. */
  chapter?: string;
  timeline?: string;
  y: number;
  height: number;
  width: number;
}

export interface Flow {
  cards: Record<string, Card>;
  arrows: Arrow[];
  rows: Row[];
  width: number;
  height: number;
}

export const CARD = { width: 260, picture: 146, exit: 30, gapX: 84, gapY: 34, title: 58, between: 56 };
/** Where an arrow comes in, and where one with nothing to say goes out: the middle of the picture. */
const MIDDLE = CARD.picture / 2;

/** `columns` is how many cards fit side by side. A `part` of a story may have scenes that nothing in it leads to. */
export function layFlow(story: Story, { body, exit: exitOf = () => CARD.exit }: Sizes, columns = 6, part = false): Flow {
  const { scenes } = story;
  const ways = new Map(Object.entries(scenes).map(([id, scene]) => [id, exitsOf(scene).filter((exit) => scenes[exit.to])]));
  const flow: Flow = { cards: {}, arrows: [], rows: [], width: 0, height: 0 };

  for (const band of bandsOf(story, part)) {
    const column = columnsOf(band.ids, ways);
    for (const [index, ids] of rowsOf(band.ids, ways, column, columns).entries()) {
      const title = index === 0 && (band.chapter || band.timeline);
      const row = drawRow(ids, column, title ? CARD.title : 0);
      flow.rows.push({ ...(title && { chapter: band.chapter, timeline: band.timeline }), ...row });
      flow.width = Math.max(flow.width, row.width);
      flow.height = row.y + row.height + CARD.between;
    }
  }
  flow.height -= CARD.between;
  return flow;

  /** Places the cards of a row and its arrows, under everything that is there. */
  function drawRow(ids: string[], column: Map<string, number>, title: number): Pick<Row, "y" | "height" | "width"> {
    const inside = new Set(ids);
    const first = Math.min(...ids.map((id) => column.get(id)!));
    const at = (id: string) => column.get(id)! - first;
    const ahead = (from: string, to: string) => inside.has(to) && at(to) > at(from);

    // An arrow over more than one column holds a place in the ones it passes by.
    interface Spot {
      id: string;
      column: number;
      from: { spot: Spot; order: number }[];
      track: number;
      real: boolean;
    }
    const spots = new Map<string, Spot>();
    const spotOf = (id: string, col: number, real: boolean) => {
      const spot = spots.get(id) ?? { id, column: col, from: [], track: 0, real };
      spots.set(id, spot);
      return spot;
    };
    for (const id of ids) spotOf(id, at(id), true);
    const trips: { exit: Exit; from: string; through: Spot[] }[] = [];
    for (const id of ids) {
      const targets = [...new Set(ways.get(id)!.filter((exit) => ahead(id, exit.to)).map((exit) => exit.to))];
      for (const exit of ways.get(id)!) {
        if (!ahead(id, exit.to)) continue;
        const order = targets.indexOf(exit.to);
        let before = spots.get(id)!;
        const through: Spot[] = [];
        for (let col = at(id) + 1; col <= at(exit.to); col++) {
          // Everyone who goes the same way shares it.
          const next = col === at(exit.to) ? spots.get(exit.to)! : spotOf(`${exit.to}@${col}`, col, false);
          if (!next.from.some((one) => one.spot === before)) next.from.push({ spot: before, order: before.real ? order : 0 });
          through.push(next);
          before = next;
        }
        trips.push({ exit, from: id, through });
      }
    }

    // The first way out goes straight ahead, and each of the others under it.
    const byColumn: Spot[][] = [];
    for (const spot of spots.values()) (byColumn[spot.column] ??= []).push(spot);
    for (const here of byColumn) {
      const wish = (spot: Spot) => (spot.from.length ? Math.min(...spot.from.map(({ spot: before, order }) => before.track + order)) : spot.column ? 1 : 0);
      const taken = new Set<number>();
      for (const spot of [...here].sort((a, b) => wish(a) - wish(b))) {
        spot.track = wish(spot);
        while (taken.has(spot.track)) spot.track++;
        taken.add(spot.track);
      }
    }

    const above = flow.rows[flow.rows.length - 1];
    const y = above ? above.y + above.height + CARD.between : 0;
    const tall: number[] = [];
    for (const { id, track, real } of spots.values()) {
      const scene = scenes[id];
      if (real) {
        const exits = exitsOf(scene).map((exit) => {
          const way = { ...exit, arrow: Boolean(scenes[exit.to]) && ahead(id, exit.to) };
          return { ...way, height: way.text === undefined && way.arrow ? 0 : exitOf(way) };
        });
        flow.cards[id] = { id, x: at(id) * (CARD.width + CARD.gapX), y: 0, height: exits.reduce((sum, exit) => sum + exit.height, body(scene)), row: flow.rows.length, exits };
      }
      tall[track] = Math.max(tall[track] ?? 0, real ? flow.cards[id].height : 14);
    }
    const top: number[] = [];
    for (let track = 0, next = y + title; track < tall.length; track++) {
      top[track] = next;
      // Nobody may be on a track in between.
      next += tall[track] === undefined ? 0 : tall[track] + CARD.gapY;
    }
    for (const id of ids) flow.cards[id].y = top[spots.get(id)!.track];
    const heightAt = (spot: Spot) => top[spot.track] + Math.min(MIDDLE, tall[spot.track] / 2);

    // In each gap, all who go to the same place go up or down on the same line.
    const lanes = byColumn.map((here) => new Map([...here].sort((a, b) => a.track - b.track).map((spot, index) => [spot, 20 + Math.min(12, 44 / here.length) * index])));
    for (const { exit, from, through } of trips) {
      const card = flow.cards[from];
      const points: [number, number][] = [[card.x + CARD.width, card.y + portOf(card, exit.key)]];
      for (const spot of through) {
        const left = spot.column * (CARD.width + CARD.gapX);
        const [, before] = points[points.length - 1];
        const height = heightAt(spot);
        if (before !== height) points.push([left - CARD.gapX + lanes[spot.column].get(spot)!, before], [left - CARD.gapX + lanes[spot.column].get(spot)!, height]);
        if (spot.real) points.push([left, height]);
      }
      flow.arrows.push({ from, key: exit.key, to: exit.to, points, ...(exit.later && { later: true }) });
    }
    return { y, height: title + tall.reduce((sum, one) => sum + one + CARD.gapY, 0) - CARD.gapY, width: byColumn.length * (CARD.width + CARD.gapX) - CARD.gapX };
  }
}

/** How far down a card an exit is. */
export function portOf({ exits, height }: Card, key: string): number {
  const at = exits.findIndex((exit) => exit.key === key);
  const under = exits.slice(at + 1).reduce((sum, exit) => sum + exit.height, 0);
  return exits[at]?.height ? height - under - exits[at].height / 2 : MIDDLE;
}

interface Band {
  chapter?: string;
  timeline?: string;
  ids: string[];
}

/** The scenes by chapter and timeline, in the order they are written, and the ones nobody reaches at the end. */
function bandsOf(story: Story, part: boolean): Band[] {
  const reached = part ? new Set(Object.keys(story.scenes)) : reachable(story);
  const bands: Band[] = [];
  const lost: Band = { chapter: "Nobody gets here", ids: [] };
  let chapter: string | undefined;
  for (const [id, scene] of Object.entries(story.scenes)) {
    chapter = scene.chapter ?? chapter;
    if (!reached.has(id)) {
      lost.ids.push(id);
      continue;
    }
    const last = bands[bands.length - 1];
    if (last && last.chapter === chapter && last.timeline === scene.timeline) last.ids.push(id);
    else bands.push({ chapter, timeline: scene.timeline, ids: [id] });
  }
  return lost.ids.length ? [...bands, lost] : bands;
}

/** How far into its band each scene is, by the longest way there. What goes back does not count. */
function columnsOf(ids: string[], ways: Map<string, Exit[]>): Map<string, number> {
  const inside = new Set(ids);
  const column = new Map<string, number>();
  const back = new Set<string>();
  const state = new Map<string, "open" | "done">();
  const order: string[] = [];
  const visit = (id: string) => {
    state.set(id, "open");
    for (const { to } of ways.get(id)!) {
      if (!inside.has(to)) continue;
      if (state.get(to) === "open") back.add(`${id}>${to}`);
      else if (!state.has(to)) visit(to);
    }
    state.set(id, "done");
    order.unshift(id);
  };
  for (const id of ids) if (!state.has(id)) visit(id);
  for (const id of order) {
    const here = column.get(id) ?? 0;
    column.set(id, here);
    for (const { to } of ways.get(id)!) if (inside.has(to) && to !== id && !back.has(`${id}>${to}`)) column.set(to, Math.max(column.get(to) ?? 0, here + 1));
  }
  return column;
}

/** Breaks a band that is too wide where the fewest arrows get cut. */
function rowsOf(ids: string[], ways: Map<string, Exit[]>, column: Map<string, number>, most: number): string[][] {
  const last = Math.max(...ids.map((id) => column.get(id)!));
  const cut = (at: number) => new Set(ids.filter((id) => column.get(id)! < at).flatMap((id) => ways.get(id)!.filter(({ to }) => (column.get(to) ?? -1) >= at).map(({ to }) => to))).size;
  const rows: string[][] = [];
  for (let from = 0; from <= last; ) {
    let end = last + 1;
    if (end - from > most) {
      end = from + most;
      for (let at = end - 1; at > from + most / 2; at--) if (cut(at) < cut(end)) end = at;
    }
    rows.push(ids.filter((id) => column.get(id)! >= from && column.get(id)! < end));
    from = end;
  }
  return rows;
}

/** The arrow as a path of SVG, with its corners rounded. */
export function pathOf(points: Arrow["points"]): string {
  const [start, ...rest] = points;
  let path = `M${start}`;
  rest.forEach(([x, y], index) => {
    const [px, py] = points[index];
    const next = rest[index + 1];
    if (!next) return void (path += `L${x},${y}`);
    const radius = Math.min(12, Math.hypot(x - px, y - py) / 2, Math.hypot(next[0] - x, next[1] - y) / 2);
    const toward = (tx: number, ty: number) => {
      const far = Math.hypot(tx - x, ty - y) || 1;
      return `${round(x + ((tx - x) / far) * radius)},${round(y + ((ty - y) / far) * radius)}`;
    };
    path += `L${toward(px, py)}Q${x},${y} ${toward(...next)}`;
  });
  return path;
}

const round = (number: number) => Math.round(number * 10) / 10;
