import type { Actor, Choice, Condition, Cue, Go, Progress, Say, Scene, Stage, Step, Story, Turn, Value } from "./types.ts";

/**
 * The rules of a playthrough, as pure functions: progress in, progress out. The engine,
 * the editor, the command line and the tests all run on this, with no screen involved.
 */

const THE_END = { title: "The End" };
const EMPTY: Stage = { place: null, people: [] };

export function holds(condition: Condition | undefined, values: Record<string, Value>): boolean {
  return (condition ?? []).every(({ name, is, value }) => {
    const now = values[name] ?? (typeof value === "number" ? 0 : typeof value === "string" ? "" : false);
    switch (is) {
      case "==":
        return now === value;
      case "!=":
        return now !== value;
      case ">":
        return now > value;
      case ">=":
        return now >= value;
      case "<":
        return now < value;
      case "<=":
        return now <= value;
    }
  });
}

/** What the picture looks like after a step. */
export function pose(stage: Stage, step: Step): Stage {
  switch (step.do) {
    case "place":
      return { ...stage, place: step.place, with: step.with };
    case "show": {
      const there = stage.people.find((actor) => actor.who === step.who);
      const actor: Actor = { who: step.who, face: step.face ?? there?.face, at: step.at ?? there?.at };
      return { ...stage, people: there ? stage.people.map((one) => (one === there ? actor : one)) : [...stage.people, actor] };
    }
    case "hide":
      return { ...stage, people: step.who === "all" ? [] : stage.people.filter((actor) => actor.who !== step.who) };
    case "say":
      if (!step.who || !step.face) return stage;
      return { ...stage, people: stage.people.map((actor) => (actor.who === step.who ? { ...actor, face: step.face } : actor)) };
    default:
      return stage;
  }
}

const SPOT = { "far-left": 0.1, left: 0.27, center: 0.5, right: 0.73, "far-right": 0.9 };

/** Where each person stands, from 0 to 1. Whoever has no place of their own shares the middle. */
export function placeActors(people: Actor[], spread = 0.2): { actor: Actor; x: number }[] {
  const free = people.filter((actor) => !actor.at);
  const span = spread * (free.length - 1);
  return people.map((actor) => ({ actor, x: actor.at ? SPOT[actor.at] : 0.5 - span / 2 + spread * free.indexOf(actor) }));
}

export interface Frame {
  /** Its place in `scene.steps`. */
  step: number;
  say: Say;
  stage: Stage;
}

/** Every picture of a scene, in order, as if every condition held. */
export function frames(scene: Scene): Frame[] {
  let stage = EMPTY;
  return scene.steps.flatMap((step, index) => {
    stage = pose(stage, step);
    return step.do === "say" ? [{ step: index, say: step, stage }] : [];
  });
}

export function startingValues(story: Story): Record<string, Value> {
  return Object.fromEntries(Object.entries(story.values).map(([name, info]) => [name, info.start]));
}

/** Starts at a scene, or at one of its steps: the ones before it happen without stopping. */
export function start(story: Story, scene: string = story.start, step = 0, values: Record<string, Value> = {}): Turn {
  const blank: Progress = {
    scene,
    step: -1,
    chapter: null,
    music: null,
    stage: EMPTY,
    values: { ...startingValues(story), ...values },
    later: [],
    returnTo: null,
    ended: null,
  };
  const turn = enter(story, blank, scene, []);
  let { progress } = turn;
  while (progress.scene === scene && progress.step < step && !progress.ended) {
    const next = walk(story.scenes[scene], progress, []);
    if (!next.stopped) break;
    progress = next.progress;
  }
  return progress === turn.progress ? turn : { progress, cues: [] };
}

/** The next line, the next scene or the ending. Does nothing while a choice is open. */
export function advance(story: Story, progress: Progress): Turn {
  if (progress.ended || openChoices(story, progress).length) return { progress, cues: [] };
  const counted = { ...progress, later: progress.later.map((event) => ({ ...event, lines: event.lines - 1 })) };
  const scene = story.scenes[progress.scene];
  const { stopped, ...turn } = walk(scene, counted, []);
  return stopped ? turn : leave(story, turn.progress, scene, turn.cues);
}

export function choose(story: Story, progress: Progress, choice: Choice): Turn {
  // Whatever is left of the scene still happens.
  const rest = walk(story.scenes[progress.scene], progress, []);
  const { progress: changed, cues } = choice.steps.reduce(act, { progress: rest.progress, cues: rest.cues });
  return go(story, changed, choice.to, cues);
}

export function currentLine(story: Story, progress: Progress): Say | null {
  const step = story.scenes[progress.scene]?.steps[progress.step];
  return step?.do === "say" ? step : null;
}

/** The choices on screen: once the last line of the scene is up. */
export function openChoices(story: Story, progress: Progress): Choice[] {
  const scene = story.scenes[progress.scene];
  if (!scene?.choices?.length || progress.ended) return [];
  const more = scene.steps.some((step, index) => index > progress.step && step.do === "say" && holds(step.if, progress.values));
  return more ? [] : scene.choices.filter((choice) => holds(choice.if, progress.values));
}

/** Puts the values into a text: "You have {money} left". */
export const fill = (text: string, values: Record<string, Value>) =>
  text.replace(/\{([A-Za-z][\w-]*)\}/g, (whole, name) => (name in values ? String(values[name]) : whole));

/** A save only fits a story that still has the line it stopped at. */
export function canResume(story: Story, progress: Progress | null | undefined): progress is Progress {
  if (!progress || progress.ended || !progress.stage || !progress.values) return false;
  const scene = story.scenes[progress.scene];
  if (!scene || progress.step >= scene.steps.length) return false;
  return Boolean(scene.steps[progress.step]?.do === "say" || openChoices(story, progress).length);
}

/** Goes through the steps up to the next line. */
function walk(scene: Scene, progress: Progress, cues: Cue[]): Turn & { stopped: boolean } {
  let turn: Turn = { progress, cues };
  for (let index = progress.step + 1; index < scene.steps.length; index++) {
    const step = scene.steps[index];
    if (!holds(step.if, turn.progress.values)) continue;
    turn = act({ progress: { ...turn.progress, step: index }, cues: turn.cues }, step);
    if (step.do === "say") return { ...turn, stopped: true };
  }
  return { progress: { ...turn.progress, step: Math.max(turn.progress.step, scene.steps.length - 1) }, cues: turn.cues, stopped: false };
}

function act({ progress, cues }: Turn, step: Step): Turn {
  if (!holds(step.if, progress.values)) return { progress, cues };
  switch (step.do) {
    case "sound":
    case "shake":
    case "flash":
      return { progress, cues: [...cues, step] };
    case "notice":
      return { progress, cues: [...cues, { do: "notice", text: fill(step.text, progress.values) }] };
    case "music":
      return { progress: { ...progress, music: step.name || null }, cues };
    case "later":
      return { progress: { ...progress, later: [...progress.later, { lines: step.lines, scene: step.scene }] }, cues };
    case "set": {
      const now = Number(progress.values[step.name] ?? 0);
      const value = step.how === "=" ? step.value : step.how === "+" ? now + Number(step.value) : now - Number(step.value);
      return { progress: { ...progress, values: { ...progress.values, [step.name]: value } }, cues };
    }
    case "show":
      return {
        progress: { ...progress, stage: pose(progress.stage, step) },
        cues: step.move && step.move !== "cut" ? [...cues, { do: "move", who: step.who, move: step.move }] : cues,
      };
    default:
      return { progress: { ...progress, stage: pose(progress.stage, step) }, cues };
  }
}

const way = (exits: Go[] | undefined, progress: Progress) => exits?.find((exit) => holds(exit.if, progress.values));

function leave(story: Story, progress: Progress, scene: Scene, cues: Cue[], visited: string[] = []): Turn {
  if (scene.ending) return { progress: { ...progress, ended: scene.ending }, cues };
  const exit = way(scene.go, progress);
  if (exit) return go(story, progress, exit.to, cues, visited);
  if (progress.returnTo) return go(story, { ...progress, returnTo: null }, progress.returnTo, cues, visited);
  return { progress: { ...progress, ended: THE_END }, cues };
}

/** Goes to a scene, unless one that is due cuts in first. */
function go(story: Story, progress: Progress, to: string, cues: Cue[], visited: string[] = []): Turn {
  const due = progress.returnTo ? undefined : progress.later.find((event) => event.lines <= 0 && story.scenes[event.scene]);
  if (!due) return enter(story, progress, to, cues, visited);
  return enter(story, { ...progress, later: progress.later.filter((event) => event !== due), returnTo: to }, due.scene, cues);
}

function enter(story: Story, progress: Progress, id: string, cues: Cue[], visited: string[] = []): Turn {
  const scene = story.scenes[id];
  // A missing scene, or silent scenes in a circle, end the story instead of freezing it.
  if (!scene || visited.includes(id)) return { progress: { ...progress, ended: THE_END }, cues };

  // Each scene starts on an empty stage, so it can be read, and drawn, on its own.
  const opened: Progress = { ...progress, scene: id, step: -1, chapter: scene.chapter ?? progress.chapter, stage: EMPTY };
  const { stopped, ...turn } = walk(scene, opened, [...cues, { do: "enter", scene: id }]);
  if (stopped || openChoices(story, turn.progress).length) return turn;
  // Nothing to say here: the scene only decides where to go.
  return leave(story, turn.progress, scene, turn.cues, [...visited, id]);
}
